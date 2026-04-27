import { MSym } from "@/components/msym";
import { type SearchableType, TYPE_LABEL } from "@/lib/search";

type Props = {
  icon: string;
  title: string;
  subtitle?: string;
  type?: SearchableType;
};

export function SearchResultRow({ icon, title, subtitle, type }: Props) {
  return (
    <div className="flex w-full items-center gap-3 px-1 py-1">
      <MSym name={icon} size={18} className="shrink-0 text-muted-foreground" />
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm text-foreground">{title}</div>
        {subtitle && <div className="truncate text-xs text-muted-foreground">{subtitle}</div>}
      </div>
      {type && (
        <span className="shrink-0 rounded-full border border-border/40 bg-card px-2 py-0.5 text-[10px] font-mono uppercase tracking-wide text-muted-foreground">
          {TYPE_LABEL[type]}
        </span>
      )}
    </div>
  );
}
