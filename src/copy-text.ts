export type CopyNavigator = {
  clipboard?: Pick<Clipboard, 'writeText'>
}

export type CopyDocument = {
  body?: Pick<HTMLElement, 'appendChild'> | null
  execCommand?: Document['execCommand']
  createElement?: Document['createElement']
}

export async function copyText(
  text: string,
  browserNavigator: CopyNavigator,
  browserDocument: CopyDocument,
): Promise<boolean> {
  if (browserNavigator.clipboard?.writeText) {
    try {
      await browserNavigator.clipboard.writeText(text)
      return true
    } catch {
      // Fall through to the legacy copy command.
    }
  }

  if (!browserDocument.body || !browserDocument.execCommand || !browserDocument.createElement) return false
  const textarea = browserDocument.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  browserDocument.body.appendChild(textarea)
  try {
    textarea.select()
    return browserDocument.execCommand('copy')
  } catch {
    return false
  } finally {
    textarea.remove()
  }
}
