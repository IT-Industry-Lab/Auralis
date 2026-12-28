import Link from 'next/link';
import { ROUTES } from '@/shared/constants/routes';
import s from './LegalDocument.module.css';

type LegalDocumentProps = {
  title: string;
  content: string;
  backHref?: string;
  backLabel?: string;
};

export const LegalDocument = ({
  title,
  content,
  backHref = ROUTES.register,
  backLabel = 'Back to Sign Up',
}: LegalDocumentProps) => {
  return (
    <div className={s.wrapper}>
      <Link href={backHref} className={s['back-link']}>
        <span aria-hidden="true">←</span> {backLabel}
      </Link>

      <h1 className={s.title}>{title}</h1>

      <p className={s.content}>{content}</p>
    </div>
  );
};
