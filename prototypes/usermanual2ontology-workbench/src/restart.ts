/** The files the server itself runs: a change needs a restart. The page's own files only need a reload. */
export const needsRestart = (name: string): boolean => /^(check|extract|manual|restart|server|turtle|types)\.ts$/.test(name);
