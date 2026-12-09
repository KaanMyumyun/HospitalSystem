import { Breadcrumb, Breadcrumbs as AriaBreadcrumbs, Link, type LinkProps } from 'react-aria-components'
import { Pictogram } from './Pictogram'
import styles from './Breadcrumbs.module.css'

type Crumb = { label: string; href?: LinkProps['href'] }

export function Breadcrumbs({ items, label }: { items: Crumb[]; label: string }) {
  return (
    <nav aria-label={label}>
      <AriaBreadcrumbs className={styles.list}>
        {items.map((item, index) => (
          <Breadcrumb key={`${index}-${item.label}`} className={styles.crumb}>
            <Link href={item.href} className={styles.link}>
              {item.label}
            </Link>
            {index < items.length - 1 && <Pictogram name="chevronRight" size={16} className={styles.separator} />}
          </Breadcrumb>
        ))}
      </AriaBreadcrumbs>
    </nav>
  )
}
