import { BridgeTool } from '../../features/tools/BridgeTool'
import { Page, SignInGate } from '../../ui/core'

export default function ToolsScreen() {
  return (
    <SignInGate what="cross-chain transfers">
      <Page>
        <BridgeTool />
      </Page>
    </SignInGate>
  )
}
