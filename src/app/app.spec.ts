import { TestBed } from '@angular/core/testing';
import { App } from './app';

describe('App', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [App],
    })
      .compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
  });

  it('should greet the visitor as Address Buddy', async () => {
    const fixture = TestBed.createComponent(App);
    await fixture.whenStable();
    const renderedPage = fixture.nativeElement as HTMLElement;
    expect(renderedPage.querySelector('h1')?.textContent).toBe("hello I'm Address Buddy");
  });
});
