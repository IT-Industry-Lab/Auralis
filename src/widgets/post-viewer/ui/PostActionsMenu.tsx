import * as Popover from '@radix-ui/react-popover';
import styles from './PostActionsMenu.module.css';

export function PostActionsMenu({
  onEdit,
  onDelete,
}: {
  onEdit: () => void;
  onDelete: () => void;
}) {
  return (
    <Popover.Root>
      <Popover.Trigger className={styles.trigger} aria-label="Post actions">
        <svg width="24" height="24" fill="currentColor" aria-hidden="true">
          <circle cx="5" cy="12" r="2" />
          <circle cx="12" cy="12" r="2" />
          <circle cx="19" cy="12" r="2" />
        </svg>
      </Popover.Trigger>
      <Popover.Content align="end" className={styles.actions} aria-label="Post actions">
        <Popover.Close type="button" onClick={onEdit}>
          <svg
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M4 20h16M4 16l1-5L15 1a2 2 0 0 1 3 0l2 2a2 2 0 0 1 0 3L10 16H4Zm9-12 5 5" />
          </svg>
          Edit Post
        </Popover.Close>
        <Popover.Close type="button" onClick={onDelete}>
          <svg
            width="24"
            height="24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M2 6h20M9 6V3h6v3M5 6l1 15h12l1-15" />
          </svg>
          Delete Post
        </Popover.Close>
      </Popover.Content>
    </Popover.Root>
  );
}
