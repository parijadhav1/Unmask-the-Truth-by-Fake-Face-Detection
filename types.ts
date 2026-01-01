
export interface AnalysisResult {
  verdict: 'Authentic Image' | 'Likely Deepfake' | 'Authentic Video' | 'Likely Deepfake Video' | string;
  confidence: number;
  reasoning: string;
  manipulations: string;
}

export interface AnalysisHistoryItem {
  id: string;
  userEmail: string;
  type: 'image' | 'video';
  previewUrl: string;
  result: AnalysisResult;
  date: string;
}

export interface LoginRecord {
  userEmail: string;
  loginDate: string;
}

export interface CurrentUser {
  name: string;
  email: string;
  role: 'user' | 'admin';
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  message: string;
  date: string;
}
