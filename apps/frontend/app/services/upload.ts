import { createServerFn } from "@tanstack/react-start";

export const uploadFile = createServerFn({ method: "POST" })
  .validator(async (formData: FormData) => {
    if (formData.get("file") && !(formData.get("file") instanceof File)) {
      throw new Error("Invalid file");
    }
    console.log(formData);
    return formData;
  })
  .handler(async ({ data }) => {
    try {
      const response = await fetch(
        `${process.env.BACKEND_URL}/api/upload/face`,
        {
          method: "POST",
          body: await data,
          headers: {
            Authorization: `Bearer ${process.env.BACKEND_TOKEN}`,
          },
        }
      );

      if (!response.ok) {
        console.error("Server error:", response);
        throw new Error("Failed to upload file");
      }

      const result = await response.json();
      console.log("Upload result:", result);

      return response.ok;
    } catch (error) {
      console.error("Upload error:", error);
      throw error;
    }
  });
