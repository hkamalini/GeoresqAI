import type {
  AssessmentRecord,
  SystemStatus,
  UserRole,
  UserSession,
} from '../types/disaster.ts';

// Kept strictly in React/JS memory (never localStorage or sessionStorage)
let inMemoryToken: string | null = null;

export function setAuthToken(token: string | null): void {
  inMemoryToken = token;
}

export function getAuthToken(): string | null {
  return inMemoryToken;
}

async function apiFetch<T>(url: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const errJson = await res.json();
      if (errJson?.error) message = errJson.error;
    } catch {
      // ignore non-json error
    }
    throw new Error(message);
  }
  return res.json() as Promise<T>;
}

export async function loginWithCredentials(
  email: string,
  password: string,
  role: UserRole
): Promise<{ user: UserSession; token: string }> {
  const data = await apiFetch<{ user: UserSession; token: string }>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password, role }),
  });
  setAuthToken(data.token);
  return data;
}

export async function registerAccount(
  email: string,
  password: string,
  name: string,
  role: UserRole
): Promise<{ user: UserSession; token: string }> {
  const data = await apiFetch<{ user: UserSession; token: string }>('/api/auth/register', {
    method: 'POST',
    body: JSON.stringify({ email, password, name, role }),
  });
  setAuthToken(data.token);
  return data;
}

export async function startDemoSession(
  role: UserRole
): Promise<{ user: UserSession; token: string }> {
  const data = await apiFetch<{ user: UserSession; token: string }>('/api/auth/demo', {
    method: 'POST',
    body: JSON.stringify({ role }),
  });
  setAuthToken(data.token);
  return data;
}

export async function fetchAssessments(): Promise<AssessmentRecord[]> {
  const data = await apiFetch<{ assessments: AssessmentRecord[] }>('/api/assessments');
  return data.assessments;
}

export async function analyzeDisasterUpload(formData: FormData): Promise<AssessmentRecord> {
  const data = await apiFetch<{ assessment: AssessmentRecord }>('/api/assessments/analyze', {
    method: 'POST',
    body: formData,
  });
  return data.assessment;
}

export async function rerunAssessmentAgents(id: string): Promise<AssessmentRecord> {
  const data = await apiFetch<{ assessment: AssessmentRecord }>(
    `/api/assessments/${encodeURIComponent(id)}/rerun-agents`,
    { method: 'POST' }
  );
  return data.assessment;
}

export async function deleteAssessment(id: string): Promise<void> {
  await apiFetch(`/api/assessments/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchSystemStatus(): Promise<SystemStatus> {
  return apiFetch<SystemStatus>('/api/system/status');
}

export async function resetDemoData(): Promise<AssessmentRecord[]> {
  const data = await apiFetch<{ assessments: AssessmentRecord[] }>('/api/system/reset-demo', {
    method: 'POST',
  });
  return data.assessments;
}

export async function clearUploadedData(): Promise<AssessmentRecord[]> {
  const data = await apiFetch<{ assessments: AssessmentRecord[] }>('/api/system/clear-uploads', {
    method: 'POST',
  });
  return data.assessments;
}

export async function downloadAuthenticatedExport(
  url: string,
  filename: string
): Promise<void> {
  const headers = new Headers();
  if (inMemoryToken) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }
  const res = await fetch(url, { headers });
  if (!res.ok) {
    throw new Error(`Export failed (${res.status})`);
  }
  const blob = await res.blob();
  const objectUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objectUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(objectUrl);
}
