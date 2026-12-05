import { useEffect, useState } from 'react'

type InstallEvent = Event & { prompt: () => Promise<{ outcome: 'accepted' | 'dismissed' }> }
const installed = () => matchMedia('(display-mode: standalone)').matches ||
  (navigator as Navigator & { standalone?: boolean }).standalone === true

export function useInstallApp() {
  const [prompt, setPrompt] = useState<InstallEvent>()
  const [standalone, setStandalone] = useState(installed)
  useEffect(() => {
    const allowInstall = (event: Event) => { event.preventDefault(); setPrompt(event as InstallEvent) }
    const finish = () => { setStandalone(true); setPrompt(undefined) }
    window.addEventListener('beforeinstallprompt', allowInstall)
    window.addEventListener('appinstalled', finish)
    return () => {
      window.removeEventListener('beforeinstallprompt', allowInstall)
      window.removeEventListener('appinstalled', finish)
    }
  }, [])
  if (standalone) return null
  return <section className="paper form"><h2>Cài The Archive</h2>
    {prompt ? <button className="quiet" onClick={() => {
      setPrompt(undefined)
      void prompt.prompt().then(result => { if (result.outcome === 'accepted') setStandalone(true) }).catch(() => {})
    }}>Thêm vào màn hình chính</button> :
      <p>Trên iPhone Safari, chọn Chia sẻ → Thêm vào MH chính. Trên Android, mở menu trình duyệt và chọn Cài đặt ứng dụng.</p>}
    <p>Mở ứng dụng một lần khi có mạng để tải giao diện trước khi dùng ngoại tuyến.</p>
  </section>
}
