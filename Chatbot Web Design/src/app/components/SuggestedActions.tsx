interface SuggestedActionsProps {
  actions: string[];
  onActionClick: (action: string) => void;
}

export function SuggestedActions({ actions, onActionClick }: SuggestedActionsProps) {
  return (
    <div className="flex flex-wrap gap-2 mb-6">
      {actions.map((action, index) => (
        <button
          key={index}
          onClick={() => onActionClick(action)}
          className="px-4 py-2 rounded-full bg-card border border-border text-foreground hover:bg-secondary hover:border-primary/30 transition-all shadow-sm"
        >
          {action}
        </button>
      ))}
    </div>
  );
}
