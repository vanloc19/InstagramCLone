import type { GroupMessage } from '@/server/groups';
export type GroupDraft = { text: string; file?: File; reply?: GroupMessage };
export function sentDraft(current: GroupDraft, submitted: GroupDraft): GroupDraft {
  return {
    text: current.text === submitted.text ? '' : current.text,
    file: current.file === submitted.file ? undefined : current.file,
    reply: current.reply === submitted.reply ? undefined : current.reply,
  };
}
