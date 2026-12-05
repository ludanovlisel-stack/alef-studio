import { auth } from "@/auth"
import { testerSandbox } from "@/server/services/tester-access"
import { TesterSwitcher } from "./TesterSwitcher"

/** Shows the cabinet switch only inside the tester's sandbox; nothing for the real teacher and real students */
export async function TesterSwitcherSlot() {
  const session = await auth()
  const userId = session?.user?.id
  const sandbox = await testerSandbox(userId)
  if (!sandbox || !userId) return null
  return <TesterSwitcher cabinets={sandbox.cabinets} currentId={userId} />
}
