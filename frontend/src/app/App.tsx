import { BrowserRouter } from 'react-router-dom';
import { domMax, LazyMotion, MotionConfig } from 'motion/react';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/features/auth/hooks/use-auth';
import { ThemeProvider, useTheme } from '@/hooks/use-theme';
import { AppRouter } from '@/app/router';

function ThemedToaster() {
  const { theme } = useTheme();
  return <Toaster theme={theme} position="bottom-right" richColors closeButton />;
}

export function App() {
  return (
    <LazyMotion features={domMax}>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <BrowserRouter>
            <AuthProvider>
              <AppRouter />
              <ThemedToaster />
            </AuthProvider>
          </BrowserRouter>
        </ThemeProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
