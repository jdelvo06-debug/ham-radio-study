import type { ComponentProps } from "react";
export default function Image({
  unoptimized,
  ...props
}: ComponentProps<"img"> & { unoptimized?: boolean }) {
  void unoptimized;
  // The offline bundle serves the unmodified local exam JPEG at its original path.
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={props.alt} {...props} />;
}
