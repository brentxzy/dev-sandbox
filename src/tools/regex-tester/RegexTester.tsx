import { Regex } from 'lucide-react'
import { ToolStub } from '../../components/ToolStub'

/**
 * Placeholder component for the Regex Tester utility.
 */
export function RegexTester() {
  return (
    <ToolStub
      name="Regex Tester"
      category="Text/Regex"
      description="Test regular expressions with live match highlighting, capture groups, and timeout protection."
      icon={Regex}
      workerPlanned
      plannedFeatures={[
        'Real-time match & capture group breakdown',
        'Flag toggles (g, i, m, s, u, d)',
        'Replace / substitution preview',
        'Worker isolation with ReDoS cancellation',
      ]}
    />
  )
}
