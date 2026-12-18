import {EyeOpenIcon} from '@sanity/icons'
import {Box, Button, Text, Tooltip} from '@sanity/ui'
import {usePresentationParams} from 'sanity/presentation'
import {useIntentLink} from 'sanity/router'
import {useDocumentPane} from 'sanity/structure'
import {getPreviewPath} from '../utils/preview-path'

// Button in the document header that opens the current page in Presentation
export function OpenPreviewButton() {
  const {documentId, documentType, displayed} = useDocumentPane()
  const inPresentation = Boolean(usePresentationParams(false))
  const slug = (displayed?.slug as {current?: string} | undefined)?.current
  const language = typeof displayed?.language === 'string' ? displayed.language : undefined
  const path = getPreviewPath(documentType, slug, language)

  const link = useIntentLink({
    intent: 'edit',
    params: {
      id: documentId,
      type: documentType,
      mode: 'presentation',
      presentation: 'presentation',
      preview: path || '/',
    },
  })

  // Already in Presentation, or the page has no slug yet
  if (inPresentation || !path) return null

  return (
    <Tooltip
      content={
        <Box padding={2}>
          <Text size={1}>Open this page in Presentation</Text>
        </Box>
      }
      placement="bottom"
      portal
    >
      <Button
        as="a"
        href={link.href}
        onClick={link.onClick}
        icon={EyeOpenIcon}
        text="Preview"
        mode="ghost"
        fontSize={1}
        padding={2}
        space={2}
      />
    </Tooltip>
  )
}
