import type { ComponentProps } from "react";
import { Prompt } from "./prompt";
import { bank } from "./bank";
type Props = Omit<ComponentProps<typeof Prompt>, "question"> & { id: string };
export default function Question({ id, ...props }: Props) {
  return <Prompt question={bank[id]} {...props} />;
}
