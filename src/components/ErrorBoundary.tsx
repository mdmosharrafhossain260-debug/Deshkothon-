import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMessage: error.message || 'অপ্রত্যাশিত ত্রুটি ঘটেছে।' };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#FDFBF7] dark:bg-[#0f1115] p-6">
          <div className="max-w-md w-full bg-white dark:bg-stone-900 border border-stone-200 dark:border-stone-800 rounded-xs p-6 text-center space-y-4 shadow-lg">
            <img
              src="/assets/aistudio/Bangladesh_News_Banner_with_River_Sunrise_aa821fe4.png"
              alt="সংবাদী"
              className="w-full h-36 object-cover rounded-xs border border-stone-200 dark:border-stone-800"
            />
            <div className="w-10 h-10 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-800 dark:text-rose-400 flex items-center justify-center mx-auto">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <h2 className="text-xl font-bold font-serif text-stone-900 dark:text-stone-100">
              কিছু একটা সমস্যা হয়েছে
            </h2>
            <p className="text-xs text-stone-600 dark:text-stone-400 leading-relaxed">
              তথ্য লোড করতে সাময়িক অসুবিধা হয়েছে। অনুগ্রহ করে পেজটি রিলোড করে আবার চেষ্টা করুন।
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="inline-flex items-center gap-2 px-4 py-2 bg-rose-900 hover:bg-rose-800 text-white text-xs font-semibold rounded transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>পুনরায় লোড করুন</span>
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
