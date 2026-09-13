"""
In-memory log buffers so the admin UI can follow an album being processed.

The pipeline already logs every step through the standard logging module, so
rather than threading a logger argument through it, a handler on the root logger
copies records into the buffer of the task currently running in this context.

Buffers live in the process only: they are for watching a job while it runs, and
are gone after a restart. What must survive is persisted on the task row itself
(status, last_error).
"""

import contextvars
import logging
import threading
from collections import OrderedDict, deque
from datetime import datetime, timezone

MAX_LINES_PER_TASK = 2000
MAX_TASKS_KEPT = 20

current_task_id: contextvars.ContextVar = contextvars.ContextVar('current_task_id', default=None)

_lock = threading.Lock()
_buffers: OrderedDict = OrderedDict()


class _Buffer:
    def __init__(self):
        self.lines = deque(maxlen=MAX_LINES_PER_TASK)
        self.next_seq = 1


def start_task_log(task_id: int) -> None:
    """Open a fresh buffer for a task, evicting the oldest ones."""
    with _lock:
        _buffers[task_id] = _Buffer()
        _buffers.move_to_end(task_id)
        while len(_buffers) > MAX_TASKS_KEPT:
            _buffers.popitem(last=False)


def append_line(task_id: int, message: str, level: str = 'INFO') -> None:
    with _lock:
        buffer = _buffers.get(task_id)
        if buffer is None:
            buffer = _Buffer()
            _buffers[task_id] = buffer
        buffer.lines.append({
            'seq': buffer.next_seq,
            'at': datetime.now(timezone.utc).isoformat(),
            'level': level,
            'message': message,
        })
        buffer.next_seq += 1


def get_lines(task_id: int, since: int = 0):
    """
    Return the lines newer than `since` plus the cursor to pass back next time.

    A cursor pointing at lines already dropped from the ring buffer simply yields
    what is left, so a slow reader loses old lines but never blocks or repeats.
    """
    with _lock:
        buffer = _buffers.get(task_id)
        if buffer is None:
            return [], since
        lines = [line for line in buffer.lines if line['seq'] > since]
        cursor = lines[-1]['seq'] if lines else since
        return lines, cursor


def has_buffer(task_id: int) -> bool:
    with _lock:
        return task_id in _buffers


class TaskLogHandler(logging.Handler):
    """Routes log records to the buffer of the task running in this context."""

    def emit(self, record: logging.LogRecord) -> None:
        task_id = current_task_id.get()
        if task_id is None:
            return
        try:
            append_line(task_id, record.getMessage(), record.levelname)
        except Exception:  # never let logging break the pipeline
            pass


def install_task_log_handler() -> None:
    root = logging.getLogger()
    if any(isinstance(handler, TaskLogHandler) for handler in root.handlers):
        return
    root.addHandler(TaskLogHandler())
