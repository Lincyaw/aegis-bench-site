import { Pager } from '../../ui/navigation';
import styles from './Construction.module.css';

export function ConstructionPager({ page, pages, onPage }: {
  page: number; pages: number; onPage: (page: number) => void;
}) {
  return pages > 1 && <Pager className={styles.pager} label={`${page + 1} / ${pages}`}
    atStart={page === 0} atEnd={page === pages - 1}
    onPrevious={() => onPage(page - 1)} onNext={() => onPage(page + 1)} />;
}
