import type { ReactNode } from 'react';

/** Compatibility wrapper: topic screens own their navigation; never paginate DOM. */
export function PageDeck({children}:{children:ReactNode}) {
 return <div className="screen-content">{children}</div>;
}