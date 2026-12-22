/**
 * Sanity CLI Configuration
 * This file configures the Sanity CLI tool with project-specific settings
 * and customizes the Vite bundler configuration.
 * Learn more: https://www.sanity.io/docs/cli
 */

import {defineCliConfig} from 'sanity/cli'
import type {Plugin} from 'vite'

// sanity dev only. Vite serves its pre-bundled dependencies to be cached for a year, which is safe
// for files asked for with a version (?v=...). But some, like the lazy DocumentInternationalizationMenu
// of @sanity/document-internationalization, are imported without one: the browser then keeps a copy
// that points to the dependencies of an older dev server, loads React twice and the Studio crashes
// with "Cannot read properties of null (reading 'useMemoCache')". Those files are checked again on
// each load instead
const revalidateUnversionedDeps: Plugin = {
  name: 'revalidate-unversioned-deps',
  apply: 'serve',
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const url = req.url ?? ''
      if (url.includes('/.sanity/vite/deps/') && !/[?&]v=/.test(url)) {
        const setHeader = res.setHeader.bind(res)
        res.setHeader = (name, value) =>
          setHeader(name, name.toLowerCase() === 'cache-control' ? 'no-cache' : value)
      }
      next()
    })
  },
}

const projectId = process.env.SANITY_STUDIO_PROJECT_ID || '<your project ID>'
const dataset = process.env.SANITY_STUDIO_DATASET || 'production'

export default defineCliConfig({
  api: {
    projectId,
    dataset,
  },
  vite: (config) => ({
    ...config,
    plugins: [...(config.plugins ?? []), revalidateUnversionedDeps],
  }),
  deployment: {
    autoUpdates: true,
  },
  studioHost: process.env.SANITY_STUDIO_STUDIO_HOST || '', // Visit https://www.sanity.io/docs/environment-variables to learn more about using environment variables for local & production.
})
