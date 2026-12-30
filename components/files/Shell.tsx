'use client';
import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { FileScreen } from './FileScreen';
import { FilesScreen } from './FilesScreen';

/**
 * Both screens live in the layout and follow the address. Every map is already in the browser,
 * so going between them (see go.ts) never waits for the server.
 */
export function Shell() {
  const id = /^\/files\/([^/]+)/.exec(usePathname())?.[1];
  // The server only names the page it was asked for.
  useEffect(() => { document.title = id ? 'Symaptic' : 'Your files · Symaptic'; }, [id]);
  return id ? <FileScreen key={id} id={id} /> : <FilesScreen />;
}
