import { Navigate, Route } from 'react-router'
import { AppLayout } from './components/AppLayout'
import { ExercisesPage } from './pages/ExercisesPage'
import { GoalEditorPage } from './pages/GoalEditorPage'
import { GoalsPage } from './pages/GoalsPage'
import { HistoryDetailPage } from './pages/HistoryDetailPage'
import { HistoryPage } from './pages/HistoryPage'
import { LiveWorkoutPage } from './pages/LiveWorkoutPage'
import { MeasurementPage } from './pages/MeasurementPage'
import { OldHistoryDetailRedirect } from './pages/OldHistoryDetailRedirect'
import { ProfilePage } from './pages/ProfilePage'
import { SettingsPage } from './pages/SettingsPage'
import { WorkoutEditorPage } from './pages/WorkoutEditorPage'
import { WorkoutSummaryPage } from './pages/WorkoutSummaryPage'
import { WorkoutsPage } from './pages/WorkoutsPage'

/**
 * All routes, as JSX. main.tsx turns them into a "data router" (createBrowserRouter),
 * which is what enables useBlocker (the "Discard changes?" prompt in the workout editor).
 */
export const appRoutes = (
  // Layout route: AppLayout renders the bottom nav and animates the matched child page.
  <Route element={<AppLayout />}>
    <Route index element={<Navigate to="/workouts" replace />} />
    <Route path="workouts" element={<WorkoutsPage />} />
    {/* Fixed paths like "history" and "live" win over :workoutId below. */}
    <Route path="workouts/history" element={<HistoryPage />} />
    <Route path="workouts/history/:sessionId" element={<HistoryDetailPage />} />
    {/* The workout in progress. */}
    <Route path="workouts/live" element={<LiveWorkoutPage />} />
    {/* Shown after Finish (replaces the workout screen in the history). */}
    <Route path="workouts/summary/:sessionId" element={<WorkoutSummaryPage />} />
    {/* "new" = create a template; a number = edit that template. */}
    <Route path="workouts/:workoutId" element={<WorkoutEditorPage />} />
    <Route path="exercises" element={<ExercisesPage />} />
    <Route path="goals" element={<GoalsPage />} />
    {/* "new" = create a goal; a number = edit that goal. */}
    <Route path="goals/:goalId" element={<GoalEditorPage />} />
    <Route path="profile" element={<ProfilePage />} />
    {/* One measurement, e.g. /profile/measurements/waist (names: see MEASUREMENT_INFO). */}
    <Route path="profile/measurements/:measurement" element={<MeasurementPage />} />
    <Route path="profile/settings" element={<SettingsPage />} />
    {/* History and Settings used to be tabs: their old addresses still work. */}
    <Route path="history" element={<Navigate to="/workouts/history" replace />} />
    <Route path="history/:sessionId" element={<OldHistoryDetailRedirect />} />
    <Route path="settings" element={<Navigate to="/profile/settings" replace />} />
    {/* Unknown URL → back to the home tab instead of a blank screen. */}
    <Route path="*" element={<Navigate to="/workouts" replace />} />
  </Route>
)
