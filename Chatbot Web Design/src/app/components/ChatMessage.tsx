import { User, Sparkles } from 'lucide-react';

interface ChatMessageProps {
  message: string;
  isBot: boolean;
  timestamp: string;
}

export function ChatMessage({ message, isBot, timestamp }: ChatMessageProps) {
  return (
    <div className={`flex gap-3 ${isBot ? 'justify-start' : 'justify-end'} mb-6`}>
      {isBot && (
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-primary flex items-center justify-center shadow-sm">
          <Sparkles className="w-5 h-5 text-primary-foreground" />
        </div>
      )}
      <div className={`flex flex-col ${isBot ? 'items-start' : 'items-end'} max-w-[75%]`}>
        <div
          className={`px-5 py-3.5 rounded-2xl ${
            isBot
              ? 'bg-card text-card-foreground border border-border shadow-sm'
              : 'bg-primary text-primary-foreground shadow-md'
          }`}
        >
          <p className="leading-relaxed">{message}</p>
        </div>
        <span className="text-xs text-muted-foreground mt-1.5 px-2">{timestamp}</span>
      </div>
      {!isBot && (
        <div className="flex-shrink-0 w-10 h-10 rounded-full bg-secondary border border-border flex items-center justify-center">
          <User className="w-5 h-5 text-secondary-foreground" />
        </div>
      )}
    </div>
  );
}
