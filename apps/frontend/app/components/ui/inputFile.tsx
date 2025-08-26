import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const InputFile = ({
  required,
  accept,
  onChange,
}: {
  required?: boolean;
  accept?: string;
  onChange?: (e: React.ChangeEvent<HTMLInputElement>) => void;
}) => {
  return (
    <div className="grid w-full lg:max-w-sm items-center gap-1.5">
      <Label htmlFor="file">Picture</Label>
      <Input
        type="file"
        name="file"
        className="file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100 file:border file:border-solid file:border-blue-700 file:rounded-md file:px-1 border-blue-600"
        required={required}
        accept={accept}
        onChange={onChange}
      />
    </div>
  );
};
