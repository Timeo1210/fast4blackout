// app/routes/index.tsx
import * as fs from "node:fs";
import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import { Button } from "@/components/ui/button";
import { signOut } from "@/services/auth.api";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { useAuthenticatedUser, useAuthentification } from "@/services/queries";

const filePath = "count.txt";

async function readCount() {
  return parseInt(
    await fs.promises.readFile(filePath, "utf-8").catch(() => "0")
  );
}

const getCount = createServerFn({
  method: "GET",
}).handler(() => {
  return readCount();
});

const updateCount = createServerFn({ method: "POST" })
  .validator((d: number) => d)
  .handler(async ({ data }) => {
    const count = await readCount();
    await fs.promises.writeFile(filePath, `${count + data}`);
  });

export const Route = createFileRoute("/")({
  component: Home,
  loader: async () => await getCount(),
});

function Home() {
  const router = useRouter();
  const state = Route.useLoaderData();
  const queryClient = useQueryClient();
  const { data } = useAuthentification();

  const handleLogout = async () => {
    await signOut();
    queryClient.resetQueries();
    router.invalidate();
  };

  return (
    <div className="flex flex-col items-center justify-center h-screen">
      <Button
        variant={"secondary"}
        onClick={() => {
          updateCount({ data: 1 }).then(() => {
            router.invalidate();
          });
        }}
      >
        Add 1 to {state}?
      </Button>
      <div className="flex" id="test">
        <div>HELLO</div>
        <div>WORLD</div>
        <div>AGAIN</div>
        <div>{data.isAuthenticated && data.user.meta.display_name}</div>
      </div>
      <div>
        {data.isAuthenticated && (
          <Button onClick={handleLogout}>
            <LogOut className="mr-2 h-4 w-4" />
            <span>Log out</span>
          </Button>
        )}
        {!data.isAuthenticated && (
          <Button>
            <Link to="/sign-in">
              <span>Sign in</span>
            </Link>
          </Button>
        )}
      </div>
    </div>
  );
}
