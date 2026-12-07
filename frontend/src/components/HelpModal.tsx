import { UNIVERSITY } from '@/config'
import { Icon } from '@/ui/Icon'
import { Modal } from '@/ui/Modal'
import { primary } from '@/ui/styles'

export function HelpModal({ close, student, onInquiry }: { close: () => void; student: boolean; onInquiry: () => void }) {
  return (
    <Modal title="Here to help you move forward" close={close}>
      <p className="text-sm leading-7 text-slate-600">Contact the {UNIVERSITY} Student Affairs office for help with your academic documents or requests.</p>
      <div className="my-6 space-y-4 rounded-xl bg-slate-50 p-5 text-sm">
        <p><strong>Email</strong><br /><a className="text-teal-700 underline" href="mailto:studentaffairs@university.edu">studentaffairs@university.edu</a></p>
        <p><strong>Office hours</strong><br />Sunday–Thursday, 9:00 AM–3:00 PM</p>
        <p><strong>Location</strong><br />Student Services Building, Ground Floor</p>
      </div>
      {student && <button onClick={onInquiry} className={`${primary} w-full`}>Submit a student inquiry<Icon name="arrow" className="h-4 w-4" /></button>}
    </Modal>
  )
}
