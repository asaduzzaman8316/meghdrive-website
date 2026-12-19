export type FlaticonName =
  | "album-collection"
  | "angle-small-down"
  | "arrow-right"
  | "arrow-up"
  | "arrow-up-right"
  | "arrows-alt"
  | "calendar-heart"
  | "camera"
  | "chart-pie"
  | "check"
  | "clock"
  | "cloud"
  | "cloud-check"
  | "cloud-upload"
  | "copy"
  | "cross"
  | "duplicate"
  | "download"
  | "file"
  | "file-audio"
  | "file-image"
  | "file-pdf"
  | "file-video"
  | "file-zipper"
  | "folder"
  | "heart"
  | "info"
  | "lock"
  | "list"
  | "menu-dots"
  | "music"
  | "play"
  | "plus"
  | "refresh"
  | "screen"
  | "search"
  | "share"
  | "sparkles"
  | "star"
  | "sign-out-alt"
  | "trash"
  | "undo"
  | "upload"
  | "user"
  | "users"
  | "eye"
  | "video-camera";

export default function FlaticonIcon({
  name,
  className = "",
}: {
  name: FlaticonName;
  className?: string;
}) {
  return <i className={`fi fi-rr-${name}${className ? ` ${className}` : ""}`} aria-hidden="true" />;
}
