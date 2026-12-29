
import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { HttpClient, HttpHeaders } from '@angular/common/http';

const API = 'http://localhost:5000/api';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [CommonModule, FormsModule],

  template: `
  <div class="shell">

    <!-- HEADER -->
    <header>
      <div class="brand">
        <span class="logo">+</span>
        <div>
          <b>CareQueue</b>
          <small>Clinic token management</small>
        </div>
      </div>

      <div *ngIf="user" class="userbar">
        {{user.name}} · {{user.role}}
        <button class="outline" (click)="logout()">Logout</button>
      </div>
    </header>

    <main>

      <!-- LOGIN AND REGISTRATION -->
      <section *ngIf="!user" class="auth card">

        <div class="intro">
          <span class="eyebrow">SMART CLINIC EXPERIENCE</span>
          <h1>Less waiting.<br><em>More caring.</em></h1>
          <p>Book your clinic token from home or manage today's patient queue.</p>
        </div>

        <div class="authform">

          <div class="tabs">
            <button [class.active]="mode==='login'"
              (click)="mode='login'">Login</button>

            <button [class.active]="mode==='register'"
              (click)="mode='register'">Create account</button>
          </div>

          <label>Account type</label>
          <select [(ngModel)]="role">
            <option value="patient">Patient</option>
            <option value="doctor">Doctor / Clinic</option>
          </select>

          <ng-container *ngIf="mode==='register'">
            <label>Full name</label>
            <input [(ngModel)]="form.name"
              placeholder="Your name">

          </ng-container>

          <label>Email</label>
          <input [(ngModel)]="form.email"
            type="email" placeholder="name@example.com">

          <ng-container *ngIf="mode==='register'">
            <label>Phone number</label>
            <input [(ngModel)]="form.phone"
              placeholder="10-digit mobile number">
          </ng-container>

          <label>Password</label>
          <input [(ngModel)]="form.password"
            type="password" placeholder="At least 8 characters">

          <div *ngIf="mode==='register' && role==='doctor'">

            <label>Clinic name</label>
            <input [(ngModel)]="form.clinicName"
              placeholder="Clinic name">

            <label>Clinic address</label>
            <input [(ngModel)]="form.address"
              placeholder="Clinic address">

          </div>

          <button class="primary full"
            (click)="submitAuth()" [disabled]="busy">

            {{busy ? 'Please wait...' :
              mode==='login' ? 'Login' : 'Create account'}}

          </button>

          <p class="error" *ngIf="error">{{error}}</p>

        </div>
      </section>


      <!-- PATIENT PORTAL -->
      <section *ngIf="user?.role==='patient'" class="dashboard">

        <div class="heading">
          <span class="eyebrow">PATIENT PORTAL</span>
          <h1>Hello, {{user.name}} 👋</h1>
          <p>Get your token and follow the queue without waiting at the clinic.</p>
        </div>

        <div class="columns">

          <!-- BOOK TOKEN -->
          <div class="card panel">

            <h2>Book a token</h2>

            <label>Select clinic</label>

            <select [(ngModel)]="selectedClinic">
              <option value="">Choose a clinic</option>

              <option *ngFor="let c of clinics"
                [value]="c.id">

                {{c.name}} — Dr. {{c.doctor_name}}

              </option>
            </select>

            <label>Reason for visit (optional)</label>

            <textarea [(ngModel)]="reason"
              placeholder="Briefly describe your visit">
            </textarea>

            <button class="primary full"
              (click)="book()" [disabled]="!selectedClinic">

              Request token

            </button>

            <p class="error" *ngIf="error">{{error}}</p>

          </div>


          <!-- PATIENT TOKEN TRACKING -->
          <div class="card panel">

            <div class="panelhead">

              <h2>Your tokens</h2>

              <button class="outline" (click)="loadMine()">
                Refresh
              </button>

            </div>

            <p class="hint">
              Queue information refreshes automatically every 15 seconds.
            </p>

            <div *ngIf="!mine.length" class="empty">
              No tokens yet. Book your first visit.
            </div>

            <article class="token" *ngFor="let a of mine">

              <div>

                <small>
                  {{a.clinic_name}} · {{a.appointment_date}}
                </small>

                <h2>
                  #{{a.token_number | number:'3.0-0'}}
                </h2>

                <span class="status">
                  {{a.status | uppercase}}
                </span>

              </div>

              <div class="wait">

                <b>{{a.ahead || 0}}</b>
                <small>Patients ahead</small>

                <strong>
                  {{a.estimated_minutes || 0}} min
                </strong>

                <small>Estimated waiting time</small>

              </div>

              <div class="queue-message">

                <p *ngIf="a.status==='waiting' && a.ahead > 1">
                  Please wait. There are {{a.ahead}} patients ahead of you.
                </p>

                <p *ngIf="a.status==='waiting' && a.ahead === 1">
                  Your turn is approaching. Please get ready!
                </p>

                <p *ngIf="a.status==='waiting' && a.ahead === 0">
                  You are next! Please wait for the doctor to call you.
                </p>

                <p *ngIf="a.status==='serving'">
                  Your turn has arrived! Please meet the doctor.
                </p>

                <p *ngIf="a.status==='completed'">
                  Your consultation is completed. Thank you!
                </p>

                <p *ngIf="a.status==='cancelled'">
                  This token has been cancelled.
                </p>

              </div>

            </article>

          </div>

        </div>

      </section>


      <!-- DOCTOR PORTAL -->
      <section
        *ngIf="user?.role==='doctor' || user?.role==='receptionist'"
        class="dashboard">

        <div class="heading">

          <span class="eyebrow">CLINIC CONTROL PANEL</span>

          <h1>Today's queue</h1>

          <p>Manage tokens and keep patients informed.</p>

        </div>

        <div class="stats">

          <div class="card stat">
            <small>TOTAL TOKENS</small>
            <b>{{summary.total || 0}}</b>
          </div>

          <div class="card stat">
            <small>WAITING</small>
            <b>{{summary.waiting || 0}}</b>
          </div>

          <div class="card stat">
            <small>IN CONSULTATION</small>
            <b>{{summary.serving || 0}}</b>
          </div>

          <div class="card stat">
            <small>COMPLETED</small>
            <b>{{summary.completed || 0}}</b>
          </div>

        </div>

        <div class="card panel">

          <div class="panelhead">

            <h2>Patient queue</h2>

            <button class="outline" (click)="loadQueue()">
              Refresh queue
            </button>

          </div>

          <div class="empty" *ngIf="!queue.length">
            No tokens for today.
          </div>

          <div class="tablewrap">

            <table *ngIf="queue.length">

              <thead>
                <tr>
                  <th>Token</th>
                  <th>Patient</th>
                  <th>Phone</th>
                  <th>Reason</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>

              <tbody>

                <tr *ngFor="let a of queue">

                  <td>
                    <b>#{{a.token_number | number:'3.0-0'}}</b>
                  </td>

                  <td>{{a.patient_name}}</td>

                  <td>{{a.phone}}</td>

                  <td>{{a.reason || '—'}}</td>

                  <td>
                    <span class="status">{{a.status}}</span>
                  </td>

                  <td>

                    <button
                      *ngIf="a.status==='waiting'"
                      class="small primary"
                      (click)="setStatus(a.id,'serving')">

                      Call patient

                    </button>

                    <button
                      *ngIf="a.status==='serving'"
                      class="small primary"
                      (click)="setStatus(a.id,'completed')">

                      Complete

                    </button>

                    <button
                      *ngIf="a.status!=='completed' &&
                             a.status!=='cancelled'"
                      class="small danger"
                      (click)="setStatus(a.id,'cancelled')">

                      Cancel

                    </button>

                  </td>

                </tr>

              </tbody>

            </table>

          </div>

        </div>

      </section>

    </main>

    <footer>
      CareQueue · A simple, calmer clinic experience
    </footer>

  </div>
  `
})

export class AppComponent implements OnInit, OnDestroy {

  user: any = null;

  mode = 'login';
  role = 'patient';

  form: any = {};

  clinics: any[] = [];
  mine: any[] = [];
  queue: any[] = [];

  summary: any = {};

  selectedClinic = '';
  reason = '';

  error = '';
  busy = false;

  // Automatic refresh timer
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  constructor(private http: HttpClient) {}


  // INITIALIZE APPLICATION
  ngOnInit() {

    const saved = localStorage.getItem('cq_user');

    if (saved) {

      this.user = JSON.parse(saved);

      this.afterLogin();

    } else {

      this.loadClinics();

    }

  }


  // STOP TIMER WHEN COMPONENT IS DESTROYED
  ngOnDestroy() {

    this.stopAutoRefresh();

  }


  // API HEADERS
  headers() {

    return new HttpHeaders({

      Authorization: 'Bearer ' + localStorage.getItem('cq_token')

    });

  }


  // LOGIN AND REGISTRATION
  submitAuth() {

    this.error = '';
    this.busy = true;

    const url = API + '/auth/' + this.mode;

    const body = this.mode === 'login'
      ? {
          email: this.form.email,
          password: this.form.password
        }
      : {
          ...this.form,
          role: this.role
        };

    this.http.post<any>(url, body).subscribe({

      next: r => {

        this.busy = false;

        localStorage.setItem('cq_token', r.token);

        localStorage.setItem(
          'cq_user',
          JSON.stringify(r.user)
        );

        this.user = r.user;

        this.afterLogin();

      },

      error: e => {

        this.busy = false;

        this.error =
          e.error?.message || 'Unable to continue';

      }

    });

  }


  // AFTER LOGIN
  afterLogin() {

    this.loadClinics();

    if (this.user.role === 'patient') {

      this.loadMine();

    } else {

      this.loadQueue();

    }

    // Start automatic refresh
    this.startAutoRefresh();

  }


  // AUTOMATIC QUEUE REFRESH EVERY 15 SECONDS
  startAutoRefresh() {

    this.stopAutoRefresh();

    this.refreshTimer = setInterval(() => {

      if (!this.user) {
        return;
      }

      if (this.user.role === 'patient') {

        this.loadMine();

      } else if (
        this.user.role === 'doctor' ||
        this.user.role === 'receptionist'
      ) {

        this.loadQueue();

      }

    }, 15000);

  }


  // STOP AUTOMATIC REFRESH
  stopAutoRefresh() {

    if (this.refreshTimer !== null) {

      clearInterval(this.refreshTimer);

      this.refreshTimer = null;

    }

  }


  // LOGOUT
  logout() {

    this.stopAutoRefresh();

    localStorage.removeItem('cq_token');
    localStorage.removeItem('cq_user');

    this.user = null;

    this.form = {};
    this.mine = [];
    this.queue = [];

    this.mode = 'login';
    this.error = '';

  }


  // LOAD CLINICS
  loadClinics() {

    this.http.get<any[]>(API + '/clinics').subscribe({

      next: r => {

        this.clinics = r;

      },

      error: e => {

        console.error('Clinic loading failed:', e);

      }

    });

  }


  // BOOK TOKEN
  book() {

    this.error = '';

    this.http.post<any>(
      API + '/appointments',

      {
        clinicId: Number(this.selectedClinic),
        reason: this.reason
      },

      {
        headers: this.headers()
      }

    ).subscribe({

      next: r => {

        this.reason = '';

        this.loadMine();

        alert(
          'Your token is #' +
          String(r.tokenNumber).padStart(3, '0')
        );

      },

      error: e => {

        this.error =
          e.error?.message || 'Booking failed';

      }

    });

  }


  // LOAD PATIENT TOKENS
  loadMine() {

    if (!this.user) {
      return;
    }

    this.http.get<any[]>(
      API + '/appointments/mine',

      {
        headers: this.headers()
      }

    ).subscribe({

      next: r => {

        this.mine = r;

      },

      error: e => {

        console.error('Token loading failed:', e);

      }

    });

  }


  // LOAD DOCTOR QUEUE
  loadQueue() {

    if (!this.user) {
      return;
    }

    this.http.get<any[]>(
      API + '/doctor/queue',

      {
        headers: this.headers()
      }

    ).subscribe({

      next: r => {

        this.queue = r;

      },

      error: e => {

        console.error('Queue loading failed:', e);

      }

    });


    this.http.get<any>(
      API + '/doctor/summary',

      {
        headers: this.headers()
      }

    ).subscribe({

      next: r => {

        this.summary = r;

      },

      error: e => {

        console.error('Summary loading failed:', e);

      }

    });

  }


  // UPDATE TOKEN STATUS
  setStatus(id: number, status: string) {

    this.http.patch(

      API + '/doctor/appointments/' + id + '/status',

      {
        status: status
      },

      {
        headers: this.headers()
      }

    ).subscribe({

      next: () => {

        this.loadQueue();

      },

      error: e => {

        alert(
          e.error?.message || 'Unable to update token status'
        );

      }

    });

  }

}
