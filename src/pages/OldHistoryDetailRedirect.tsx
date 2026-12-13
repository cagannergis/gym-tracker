import { Navigate, useParams } from 'react-router'

/** The old address of a finished workout (/history/5) → its current one. */
export function OldHistoryDetailRedirect() {
  const { sessionId } = useParams()
  return <Navigate to={`/workouts/history/${sessionId}`} replace />
}
