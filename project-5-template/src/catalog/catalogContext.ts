// The catalog the screens read. It is the built-in SRD catalog plus any content packs the player has loaded, so the page
// provides it (App.tsx); a screen rendered on its own gets the built-in catalog.
import { createContext, useContext } from 'react'
import { catalog as builtIn } from './load'
import type { Catalog } from './types'

export const CatalogContext = createContext<Catalog>(builtIn)

export const useCatalog = (): Catalog => useContext(CatalogContext)
