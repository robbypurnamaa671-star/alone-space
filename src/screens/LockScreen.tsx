import { Lock } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Logo } from '../components/Logo'
import { Button } from '../components/ui'
import { unlock } from '../services/applock'

export default function LockScreen({ onUnlock }: { onUnlock: () => void }) {
  const [failed, setFailed] = useState(false)
  const tryUnlock = async () => {
    setFailed(false)
    if (await unlock()) onUnlock()
    else setFailed(true)
  }
  useEffect(() => {
    tryUnlock()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  return (
    <div className="pt-safe pb-safe flex min-h-full flex-col items-center justify-center gap-6 px-8 text-center">
      <Logo size={72} />
      <div>
        <h1 className="serif text-3xl">Alone Space is locked</h1>
        <p className="mt-2 text-muted">Unlock with your fingerprint, face or screen lock.</p>
        {failed && <p className="mt-3 text-sm text-muted" role="status">Not unlocked. Try again when you are ready.</p>}
      </div>
      <Button variant="primary" size="lg" icon={<Lock size={18} />} onClick={tryUnlock}>
        Unlock
      </Button>
    </div>
  )
}
