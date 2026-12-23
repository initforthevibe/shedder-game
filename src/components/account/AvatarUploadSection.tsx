"use client";

import { useRef, useState } from "react";
import { AvatarUploadView } from "@/components/account/AvatarUploadView";
import { CLIENT_MAX_EDGE_PX, MAX_UPLOAD_BYTES, fitWithin, uploadErrorMessage } from "@/lib/avatarUpload";

/**
 * Shrinks a big photo in the browser so phone pictures fit the upload limit. A convenience only:
 * the server validates and re-encodes whatever arrives. Falls back to the original file when the
 * browser cannot decode it (the server then answers).
 */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const { width, height } = fitWithin(bitmap.width, bitmap.height, CLIENT_MAX_EDGE_PX);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.9));
    return blob && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

/** The account page's upload container: file input, the two requests, one request at a time. */
export function AvatarUploadSection({
  initialStatus,
  initialPreviewUrl,
  moderationHref,
}: {
  initialStatus: string | null;
  initialPreviewUrl: string | null;
  moderationHref?: string;
}) {
  const input = useRef<HTMLInputElement>(null);
  const latch = useRef(false);
  const [status, setStatus] = useState(initialStatus);
  const [previewUrl, setPreviewUrl] = useState(initialPreviewUrl);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onFile(file: File | undefined) {
    if (!file || latch.current) return;
    latch.current = true;
    setBusy(true);
    setError(null);
    try {
      const body = await shrink(file);
      if (body.size > MAX_UPLOAD_BYTES) {
        setError(uploadErrorMessage("too_big"));
        return;
      }
      const form = new FormData();
      form.set("file", body, "picture");
      const res = await fetch("/api/account/avatar-upload", { method: "POST", body: form });
      if (res.ok) {
        // Show their own picture at once from the local file; the server copy is private.
        setPreviewUrl((old) => {
          if (old?.startsWith("blob:")) URL.revokeObjectURL(old);
          return URL.createObjectURL(body);
        });
        setStatus("pending");
      } else {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(uploadErrorMessage(json?.error));
      }
    } catch {
      setError(uploadErrorMessage("network"));
    } finally {
      latch.current = false;
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function onRemove() {
    if (latch.current) return;
    latch.current = true;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/account/avatar-upload", { method: "DELETE" });
      if (res.ok) {
        setStatus(null);
        setPreviewUrl(null);
      } else {
        const json = (await res.json().catch(() => null)) as { error?: string } | null;
        setError(uploadErrorMessage(json?.error));
      }
    } catch {
      setError(uploadErrorMessage("network"));
    } finally {
      latch.current = false;
      setBusy(false);
    }
  }

  return (
    <>
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => void onFile(e.target.files?.[0])}
      />
      <AvatarUploadView
        status={status}
        previewUrl={previewUrl}
        busy={busy}
        error={error}
        onPick={() => input.current?.click()}
        onRemove={() => void onRemove()}
        moderationHref={moderationHref}
      />
    </>
  );
}
