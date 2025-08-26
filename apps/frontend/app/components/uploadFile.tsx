import { useAuthenticatedUser } from "@/services/queries";
import { Layout } from "@/components/layout";
import { InputFile } from "@/components/ui/inputFile";
import { Button } from "@/components/ui/button";
import { uploadFile } from "@/services/upload";
import { toast } from "sonner";
import { useMutation } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

interface UploadFileProps {
  onUploadSuccess?: () => void;
  className?: string;
}

export const UploadFile = ({ onUploadSuccess, className }: UploadFileProps) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const {
    data: { user },
  } = useAuthenticatedUser();

  // Cleanup preview URL on component unmount
  useEffect(() => {
    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
    };
  }, [previewUrl]);

  // Handle file selection for preview
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      // Cleanup previous preview
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
      }
      setPreviewUrl(URL.createObjectURL(file));
    }
  };

  const uploadFileMutation = useMutation({
    mutationFn: uploadFile,
    onSuccess: async () => {
      toast.success("File uploaded successfully.");
      onUploadSuccess?.();
    },
    onError: (error) => {
      console.error("Upload error:", error);
      toast.error("Failed to upload file");
    },
  });

  const onSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    formData.append("user_id", user.id);
    uploadFileMutation.mutate({
      data: formData,
    });
  };

  return (
    <Layout className={`items-center gap-2 max-w-md ${className}`}>
      <form className="flex flex-col gap-2 w-full" onSubmit={onSubmit}>
        <InputFile
          required
          accept="image/png, image/jpeg"
          onChange={handleFileChange}
        />

        {previewUrl && (
          <div className="relative w-full aspect-square rounded-lg overflow-hidden">
            <img
              src={previewUrl}
              alt="Preview"
              className="w-full h-full object-cover"
            />
          </div>
        )}

        <Button
          disabled={
            uploadFileMutation.isPending || uploadFileMutation.isSuccess
          }
          type="submit"
        >
          Upload
          {uploadFileMutation.isPending && (
            <Loader2 className="ml-2 h-4 w-4 animate-spin" />
          )}
        </Button>
      </form>
    </Layout>
  );
};
