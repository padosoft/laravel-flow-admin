import type { Preview } from '@storybook/react-vite';
import '@xyflow/react/dist/style.css';
import '../src/theme/theme.css';
import '../src/theme/studio.css';

// The stories use the Italian fixture labels: dates and numbers follow the document language.
document.documentElement.lang = 'it';

const preview: Preview = {
  parameters: { layout: 'fullscreen' },
  globalTypes: {
    theme: {
      description: 'flow-studio theme',
      toolbar: { title: 'Theme', icon: 'circlehollow', items: ['light', 'dark'], dynamicTitle: true },
    },
  },
  initialGlobals: { theme: 'light' },
  decorators: [
    (Story, context) => (
      <div data-fs-theme={context.parameters.fsTheme ?? context.globals.theme} style={{ height: '100vh' }}>
        <Story />
      </div>
    ),
  ],
};

export default preview;
