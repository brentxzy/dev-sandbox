import { Braces } from 'lucide-react'
import { ToolStub } from '../../components/ToolStub'

/**
 * Placeholder component for the JSON / YAML Formatter utility.
 */
export function JsonYamlFormatter() {
  return (
    <ToolStub
      name="JSON / YAML Formatter"
      category="Formatters"
      description="Validate, prettify, minify, and convert between JSON and YAML in a background worker."
      icon={Braces}
      workerPlanned
      plannedFeatures={[
        'Syntax validation with line/column diagnostics',
        'JSON ↔ YAML bidirectional conversion',
        'Configurable indentation & key sorting',
        'Worker-offloaded parsing for large payloads',
      ]}
    />
  )
}
