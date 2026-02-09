import { useState, useEffect } from 'react'
import './Project.css'

export type ProjectStepStage = 'todo' | 'in_progress' | 'done'

export interface ProjectStep {
  id: string
  text: string
  stage: ProjectStepStage
}

export interface ProjectItem {
  id: string
  name: string
  steps: ProjectStep[]
  createdAt: number
}

const STORAGE_KEY = 'planner-projects'

const STAGE_ORDER: ProjectStepStage[] = ['todo', 'in_progress', 'done']
const STAGE_LABELS: Record<ProjectStepStage, string> = {
  todo: 'To do',
  in_progress: 'In progress',
  done: 'Done',
}

function loadProjects(): ProjectItem[] {
  try {
    const s = localStorage.getItem(STORAGE_KEY)
    return s ? JSON.parse(s) : []
  } catch {
    return []
  }
}

function saveProjects(projects: ProjectItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(projects))
}

function reorder<T>(list: T[], fromIndex: number, toIndex: number): T[] {
  if (fromIndex === toIndex) return list
  const next = [...list]
  const [moved] = next.splice(fromIndex, 1)
  next.splice(toIndex, 0, moved)
  return next
}

function Project() {
  const [projects, setProjects] = useState<ProjectItem[]>(loadProjects)
  const [newProjectName, setNewProjectName] = useState('')
  const [expandedProjectId, setExpandedProjectId] = useState<string | null>(null)
  const [newStepText, setNewStepText] = useState('')
  const [editingStepId, setEditingStepId] = useState<string | null>(null)
  const [draggingProjectId, setDraggingProjectId] = useState<string | null>(null)
  const [draggingStep, setDraggingStep] = useState<{ projectId: string; stepId: string } | null>(null)

  useEffect(() => {
    saveProjects(projects)
  }, [projects])

  const addProject = () => {
    const name = newProjectName.trim() || 'Untitled project'
    const project: ProjectItem = {
      id: crypto.randomUUID(),
      name,
      steps: [],
      createdAt: Date.now(),
    }
    setProjects([project, ...projects])
    setNewProjectName('')
    setExpandedProjectId(project.id)
  }

  const removeProject = (id: string) => {
    setProjects(projects.filter((p) => p.id !== id))
    if (expandedProjectId === id) setExpandedProjectId(null)
  }

  const addStep = (projectId: string) => {
    const text = newStepText.trim()
    if (!text) return
    const step: ProjectStep = {
      id: crypto.randomUUID(),
      text,
      stage: 'todo',
    }
    setProjects(
      projects.map((p) =>
        p.id === projectId ? { ...p, steps: [...p.steps, step] } : p
      )
    )
    setNewStepText('')
  }

  const removeStep = (projectId: string, stepId: string) => {
    setProjects(
      projects.map((p) =>
        p.id === projectId ? { ...p, steps: p.steps.filter((s) => s.id !== stepId) } : p
      )
    )
  }

  const cycleStepStage = (projectId: string, stepId: string) => {
    setProjects(
      projects.map((p) => {
        if (p.id !== projectId) return p
        return {
          ...p,
          steps: p.steps.map((s) => {
            if (s.id !== stepId) return s
            const idx = STAGE_ORDER.indexOf(s.stage)
            const next = STAGE_ORDER[(idx + 1) % STAGE_ORDER.length]
            return { ...s, stage: next }
          }),
        }
      })
    )
  }

  const updateStepText = (projectId: string, stepId: string, text: string) => {
    const t = text.trim()
    if (!t) return
    setProjects(
      projects.map((p) =>
        p.id === projectId
          ? { ...p, steps: p.steps.map((s) => (s.id === stepId ? { ...s, text: t } : s)) }
          : p
      )
    )
    setEditingStepId(null)
  }

  const handleProjectDragStart = (e: React.DragEvent, projectId: string) => {
    setDraggingProjectId(projectId)
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', projectId)
  }

  const handleProjectDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleProjectDragEnd = () => {
    setDraggingProjectId(null)
  }

  const handleProjectDrop = (e: React.DragEvent, targetProjectId: string) => {
    e.preventDefault()
    const fromId = draggingProjectId ?? e.dataTransfer.getData('text/plain')
    if (!fromId || fromId === targetProjectId) return
    const fromIndex = projects.findIndex((p) => p.id === fromId)
    const toIndex = projects.findIndex((p) => p.id === targetProjectId)
    if (fromIndex < 0 || toIndex < 0) return
    setProjects(reorder(projects, fromIndex, toIndex))
    setDraggingProjectId(null)
  }

  const handleStepDragStart = (e: React.DragEvent, projectId: string, stepId: string) => {
    setDraggingStep({ projectId, stepId })
    e.dataTransfer.effectAllowed = 'move'
    e.dataTransfer.setData('text/plain', stepId)
  }

  const handleStepDragOver = (e: React.DragEvent) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleStepDragEnd = () => {
    setDraggingStep(null)
  }

  const handleStepDrop = (e: React.DragEvent, projectId: string, targetStepId: string) => {
    e.preventDefault()
    const from = draggingStep
    const fromStepId = from?.stepId ?? e.dataTransfer.getData('text/plain')
    if (!fromStepId || fromStepId === targetStepId) return
    if (from && from.projectId !== projectId) return // only reorder within the same project

    const project = projects.find((p) => p.id === projectId)
    if (!project) return
    const fromIndex = project.steps.findIndex((s) => s.id === fromStepId)
    const toIndex = project.steps.findIndex((s) => s.id === targetStepId)
    if (fromIndex < 0 || toIndex < 0) return

    setProjects(
      projects.map((p) => {
        if (p.id !== projectId) return p
        return { ...p, steps: reorder(p.steps, fromIndex, toIndex) }
      })
    )
    setDraggingStep(null)
  }

  return (
    <div className="project">
      <div className="project-create">
        <input
          className="project-create-input"
          placeholder="New project name..."
          value={newProjectName}
          onChange={(e) => setNewProjectName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addProject()}
        />
        <button className="project-create-btn" onClick={addProject}>
          Create project
        </button>
      </div>

      <div className="project-cards">
        {projects.map((proj) => (
          <div
            key={proj.id}
            className={`project-card ${expandedProjectId === proj.id ? 'expanded' : ''} ${draggingProjectId === proj.id ? 'dragging' : ''}`}
            onDragOver={handleProjectDragOver}
            onDrop={(e) => handleProjectDrop(e, proj.id)}
          >
            <div
              className="project-card-header"
              onClick={() => setExpandedProjectId((id) => (id === proj.id ? null : proj.id))}
              role="button"
              tabIndex={0}
              draggable
              onDragStart={(e) => handleProjectDragStart(e, proj.id)}
              onDragEnd={handleProjectDragEnd}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  setExpandedProjectId((id) => (id === proj.id ? null : proj.id))
                }
              }}
            >
              <h3 className="project-card-title">{proj.name}</h3>
              <span className="project-card-stats">
                {proj.steps.filter((s) => s.stage === 'done').length}/{proj.steps.length} done
              </span>
              <button
                type="button"
                className="project-card-remove"
                onClick={(e) => {
                  e.stopPropagation()
                  if (window.confirm(`Delete project "${proj.name}"? This can't be undone.`)) {
                    removeProject(proj.id)
                  }
                }}
                aria-label="Remove project"
              >
                ×
              </button>
            </div>

            {expandedProjectId === proj.id && (
              <div className="project-card-body">
                <div className="project-steps">
                  {proj.steps.map((step) => (
                    <div
                      key={step.id}
                      className={`project-step project-step-${step.stage} ${draggingStep?.projectId === proj.id && draggingStep.stepId === step.id ? 'dragging' : ''}`}
                      draggable
                      onDragStart={(e) => handleStepDragStart(e, proj.id, step.id)}
                      onDragEnd={handleStepDragEnd}
                      onDragOver={handleStepDragOver}
                      onDrop={(e) => handleStepDrop(e, proj.id, step.id)}
                    >
                      <button
                        type="button"
                        className="project-step-check"
                        onClick={() => cycleStepStage(proj.id, step.id)}
                        title={STAGE_LABELS[step.stage]}
                        aria-label={`Cycle stage: ${STAGE_LABELS[step.stage]}`}
                      >
                        {step.stage === 'todo' && <span className="project-step-circle" />}
                        {step.stage === 'in_progress' && <span className="project-step-half" />}
                        {step.stage === 'done' && (
                          <svg className="project-step-checkmark" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                            <polyline points="20 6 9 17 4 12" />
                          </svg>
                        )}
                      </button>
                      {editingStepId === step.id ? (
                        <input
                          className="project-step-input"
                          defaultValue={step.text}
                          autoFocus
                          onBlur={(e) => updateStepText(proj.id, step.id, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              updateStepText(proj.id, step.id, (e.target as HTMLInputElement).value)
                            }
                            if (e.key === 'Escape') setEditingStepId(null)
                          }}
                        />
                      ) : (
                        <span
                          className={`project-step-text ${step.stage === 'done' ? 'done' : ''}`}
                          onClick={() => setEditingStepId(step.id)}
                        >
                          {step.text}
                        </span>
                      )}
                      <button
                        type="button"
                        className="project-step-remove"
                        onClick={() => removeStep(proj.id, step.id)}
                        aria-label="Remove step"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
                <div className="project-add-step">
                  <input
                    className="project-add-step-input"
                    placeholder="Add step..."
                    value={newStepText}
                    onChange={(e) => setNewStepText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        addStep(proj.id)
                      }
                    }}
                  />
                  <button
                    type="button"
                    className="project-add-step-btn"
                    onClick={() => addStep(proj.id)}
                  >
                    Add
                  </button>
                </div>
              </div>
            )}
          </div>
        ))}
      </div>

      {projects.length === 0 && (
        <p className="project-empty">No projects yet. Create one above.</p>
      )}
    </div>
  )
}

export default Project
