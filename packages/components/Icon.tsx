import { icons } from "../constants/icons";
export function Icon({ name, small = false }: { name: string; small?: boolean }) {
  return (
    <svg
      className={"icon " + (small ? "sm" : "")}
      viewBox="0 0 24 24"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: icons[name] ?? icons.box }}
    />
  );
}
