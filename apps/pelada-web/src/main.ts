import { bootstrapApplication } from '@angular/platform-browser';
import { appConfig } from './app/app.config';
import { AppComponent } from './app/app.component';
import { preventIosInputZoom } from './app/core/native/ios-input-zoom';

preventIosInputZoom();

bootstrapApplication(AppComponent, appConfig)
  .catch((err) => console.error(err));
