import Markdown from 'react-markdown'

export function JournalText({ body, language }: { body: string; language?: 'vi' | 'en' }) {
  return <div className="journal-preview" lang={language}>
    <Markdown skipHtml disallowedElements={['a', 'img']} unwrapDisallowed>{body}</Markdown>
  </div>
}
