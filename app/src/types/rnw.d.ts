// react-native-web: dataSet → data-* атрибуты (используются для печати PDF-справки)
import 'react-native';

declare module 'react-native' {
  interface ViewProps {
    dataSet?: Record<string, string | number | boolean>;
  }
  interface ScrollViewProps {
    dataSet?: Record<string, string | number | boolean>;
  }
}
