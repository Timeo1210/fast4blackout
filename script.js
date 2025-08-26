const buttonEl = document.querySelector("button");
const statusEl = document.querySelector(".status");
const filesInput = document.getElementById("files");
buttonEl.addEventListener("click", async () => {
  // const files = filesInput.files;
  const imgRes = await fetch(
    "https://scontent-cdg4-2.xx.fbcdn.net/v/t39.30808-6/481115035_122141923262488614_8469238981273928423_n.jpg?_nc_cat=107&ccb=1-7&_nc_sid=24ef35&_nc_ohc=ACqHqhMBPhAQ7kNvwEYQs-G&_nc_oc=Adkd68zkJIcRyGwKRbt8sKi8qLYZtB1NsLTwdnrutHKwbk3E40i5FvZVIWRybj5c9BfJQOcIBNMgVkpGF4L3Spp_&_nc_zt=23&_nc_ht=scontent-cdg4-2.xx&_nc_gid=0qFb-39BILVGhbK3_m25IQ&oh=00_AYFxsbhyub0GALTolDmnlOJKoANrjIFNUSeuGFsLet3cnw&oe=67F69821"
  );
  const imgBlob = await imgRes.blob();
  const imgFile = new File([imgBlob], "image.jpg", {
    type: imgBlob.type,
  });
  // filesInput.files.push(imgFile);
  // const files = filesInput.files;
  const files = [imgFile];

  // const blobs = [new Blob(files[0].fromArrayBuffer())];

  //ensures at least an image file is selected
  if (files.length === 0) {
    statusEl.textContent = "No files selected.";
    return;
  }
  //checks if the Web Share API is supported
  if (!navigator.canShare) {
    statusEl.textContent = `Your browser doesn't support the Web Share API.`;
    return;
  }
  //validates the files
  if (navigator.canShare({ files: files })) {
    try {
      await navigator.share({
        files: files,
        title: "Image Files",
        text: "some sample image files",
      });
      statusEl.textContent = "Shared successfully!";
    } catch (error) {
      statusEl.textContent = `${error.message}`;
    }
  } else {
    statusEl.textContent = `Your system doesn't support sharing these files.`;
  }
});
