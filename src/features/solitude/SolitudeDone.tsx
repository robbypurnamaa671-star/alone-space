import { Check } from 'lucide-react'
import { useState } from 'react'
import { Navigate, useNavigate, useParams } from 'react-router'
import { MoodPicker } from '../../components/bits'
import { Button, Label, TextArea, Toggle } from '../../components/ui'
import { REFLECTION_PROMPTS } from '../../content/prompts'
import { saveJournal, updateSolitudeReflection, useData } from '../../services/store'
import { toast } from '../../services/toast'
import type { Mood } from '../../types/models'
import { fmtMinutes } from '../../utils/date'
import { sessionTitle } from './SolitudeSetup'

export default function SolitudeDone() {
  const { id } = useParams()
  const nav = useNavigate()
  const s = useData().solitude.find((x) => x.id === id)
  const [text, setText] = useState(s?.reflection ?? '')
  const [mood, setMood] = useState<Mood | null>(s?.reflectionMood ?? null)
  const [toJournal, setToJournal] = useState(false)
  const [reflect, setReflect] = useState(false)
  if (!s) return <Navigate to="/" replace />
  const prompt = REFLECTION_PROMPTS[s.startedAt.length % REFLECTION_PROMPTS.length]

  const save = async () => {
    await updateSolitudeReflection(s.id, text.trim(), mood)
    if (toJournal && text.trim()) await saveJournal({ title: `After ${sessionTitle(s).toLowerCase()}`, body: text.trim(), mood, tags: ['reflection'], prompt })
    toast('Reflection saved')
    nav('/', { replace: true })
  }

  return (
    <div className="pt-safe pb-safe anim-page mx-auto flex min-h-full max-w-xl flex-col px-6">
      <div className="flex flex-col items-center pt-14 text-center">
        <span className="flex h-20 w-20 items-center justify-center rounded-full bg-sage-soft text-sage">
          <Check size={36} strokeWidth={1.6} />
        </span>
        <h1 className="serif mt-6 text-3xl">{s.completed ? 'Your session is complete' : 'Session ended'}</h1>
        <p className="mt-2 text-muted">
          {fmtMinutes(s.actualSec / 60)} of {sessionTitle(s).toLowerCase()}. {s.completed ? 'Take your time coming back.' : 'Every quiet minute counts.'}
        </p>
      </div>

      {!reflect ? (
        <div className="mt-auto flex flex-col gap-2 pb-10 pt-10">
          <Button variant="primary" size="lg" onClick={() => setReflect(true)}>Add a short reflection</Button>
          <Button size="lg" onClick={() => nav('/', { replace: true })}>Return to my space</Button>
        </div>
      ) : (
        <div className="anim-pop mt-8 pb-10">
          <Label label={prompt}>
            <TextArea rows={5} value={text} maxLength={5000} onChange={(e) => setText(e.target.value)} placeholder="A few words are enough." className="serif !text-lg" autoFocus />
          </Label>
          <p className="mb-2 text-sm font-medium">How do you feel now? <span className="font-normal text-muted">Optional</span></p>
          <MoodPicker value={mood} onChange={setMood} allowNone compact />
          <div className="mt-3">
            <Toggle checked={toJournal} onChange={setToJournal} label="Also add to my journal" />
          </div>
          <div className="mt-4 flex gap-2">
            <Button className="flex-1" onClick={() => nav('/', { replace: true })}>Skip</Button>
            <Button variant="primary" className="flex-1" onClick={save} disabled={!text.trim() && !mood}>Save</Button>
          </div>
        </div>
      )}
    </div>
  )
}
