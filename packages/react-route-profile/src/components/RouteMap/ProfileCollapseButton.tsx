import { MdKeyboardArrowDown, MdKeyboardArrowUp } from "react-icons/md";
import { useI18n } from "../../i18n";

export function ProfileCollapseButton({ collapsed, onToggle, className }: {
  collapsed: boolean;
  onToggle: () => void;
  className: string;
}) {
  const { routeMap } = useI18n();
  const label = collapsed ? routeMap.restoreProfile : routeMap.collapseProfile;
  const Icon = collapsed ? MdKeyboardArrowUp : MdKeyboardArrowDown;
  return (
    <button type="button" className={className} aria-expanded={!collapsed} title={label} aria-label={label} onClick={onToggle}>
      <Icon size={26} aria-hidden />
    </button>
  );
}
