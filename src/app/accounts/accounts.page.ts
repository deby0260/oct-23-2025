// accounts.page.ts
import { Component, OnInit, ViewChild, ElementRef, inject } from '@angular/core';
import {
  Firestore, collection, collectionData, query, orderBy,
  doc, updateDoc, deleteDoc, setDoc
} from '@angular/fire/firestore';
import { Observable, combineLatest, of } from 'rxjs';
import { catchError, map, startWith } from 'rxjs/operators';
import { AlertController, ToastController } from '@ionic/angular';

type UserDoc = {
  id?: string;
  fullName?: string;
  email?: string;
  contactNumber?: string;
  profilePicture?: string;
  uid?: string;
  // Guardian fields
  guardianName?: string;
  guardianEmail?: string;
  guardianGmail?: string;
  gradeLevel?: string;
  idNumber?: string;
  isInFamilyList?: boolean;
};
type UserRow = UserDoc & { __col: string };

@Component({
  selector: 'app-accounts',
  templateUrl: './accounts.page.html',
  styleUrls: ['./accounts.page.scss'],
  standalone: false,
})
export class AccountsPage implements OnInit {
  private firestore = inject(Firestore);
  private alertCtrl = inject(AlertController);
  private toastCtrl = inject(ToastController);

  users$!: Observable<UserRow[]>;
  loading = true;
  errorMsg: string | null = null;
  debugMessages: string[] = [];

  // Search functionality
  searchTerm = '';
  filteredUsers: UserRow[] = [];
  allUsers: UserRow[] = [];

  // Edit modal state
  editOpen = false;
  editDraft: UserRow = { __col: 'Registerd' };
  generatedPassword: string = '';
  isVerified: boolean = false;
  verifiedStudent: any = null;

  @ViewChild('photoInput') photoInput!: ElementRef<HTMLInputElement>;

  ngOnInit() {
    this.loadUsers();
  }

  trackById = (_: number, u: UserRow) => `${u.__col}/${u.id}`;

  private stream(colName: string): Observable<UserRow[]> {
    const ref = collection(this.firestore, colName);
    const qRef = query(ref, orderBy('fullName', 'asc'));
    const familiesRef = collection(this.firestore, 'List Of Families');

    return combineLatest([
      (collectionData(qRef, { idField: 'id' }) as Observable<UserDoc[]>),
      collectionData(familiesRef) as Observable<any[]>
    ]).pipe(
      map(([users, families]) => {
        return users.map(u => {
          // Check if this guardian is in the family list
          const isInFamily = colName === 'Students' && families.some(f =>
            f.parentFullName?.toLowerCase() === u.fullName?.toLowerCase() ||
            f.parentEmail?.toLowerCase() === u.email?.toLowerCase()
          );
          return { ...u, __col: colName, isInFamilyList: isInFamily } as UserRow;
        });
      }),
      catchError(() => of([] as UserRow[]))
    );
  }

  private streamStudents(colName: string): Observable<UserRow[]> {
    const ref = collection(this.firestore, colName);
    const qRef = query(ref, orderBy('fullName', 'asc'));
    return (collectionData(qRef, { idField: 'id' }) as Observable<UserDoc[]>).pipe(
      map(arr => arr.map(u => {
        // For students, use guardianName as fullName for display
        return {
          ...u,
          fullName: u.guardianName || u.fullName,
          email: u.guardianEmail || u.guardianGmail || u.email,
          __col: colName
        } as UserRow;
      })),
      catchError(() => of([] as UserRow[]))
    );
  }

  private loadUsers() {
    const primary$ = this.stream('Registerd');   // your main collection
    const alt1$    = this.stream('Registered');  // optional
    const alt2$    = this.stream('regsiterd');   // optional
    const students$ = this.streamStudents('Students'); // Students collection

    this.users$ = combineLatest([primary$, alt1$, alt2$, students$]).pipe(
      map(([a, b, c, d]) => {
        const merged = [...a, ...b, ...c, ...d];
        this.debug(`Loaded users: Registerd=${a.length}, Registered=${b.length}, regsiterd=${c.length}, Students=${d.length}, total=${merged.length}`);
        return merged;
      }),
      startWith([] as UserRow[]),
      catchError((err) => {
        this.errorMsg = (err && err.message) || 'Failed to load users.';
        this.debug(`Error: ${this.errorMsg}`);
        return of([] as UserRow[]);
      })
    );

    this.users$.subscribe({
      next: (users) => {
        this.loading = false;
        this.allUsers = users;
        this.filterUsers();
      },
      error: () => (this.loading = false)
    });
  }

  doRefresh(ev: CustomEvent) {
    this.loading = true;
    this.loadUsers();
    setTimeout(() => (ev.target as any).complete(), 400);
  }

  shortUid(uid?: string) {
    return uid ? `${uid.slice(0, 6)}…${uid.slice(-4)}` : '';
  }

  isGuardianVerified(): boolean {
    return this.editDraft.__col === 'Students' && !!this.editDraft.isInFamilyList;
  }

  // ----- Edit flow with image support -----
  openEdit(user: UserRow) {
    this.editDraft = { ...user }; // shallow copy so we can cancel safely
    this.generatedPassword = '';
    this.isVerified = false;
    this.verifiedStudent = null;
    this.editOpen = true;
  }
  closeEdit() {
    this.editOpen = false;
    this.generatedPassword = '';
    this.isVerified = false;
    this.verifiedStudent = null;
  }

  triggerPhotoPicker() {
    if (this.photoInput) this.photoInput.nativeElement.click();
  }

  onPhotoSelected(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files && input.files[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = reader.result as string; // "data:image/..;base64,..."
      this.editDraft.profilePicture = dataUrl;
    };
    reader.readAsDataURL(file);
    input.value = ''; // reset so same file can be selected again if needed
  }

  removePhoto() {
    this.editDraft.profilePicture = '';
  }

  // Generate random password
  generatePassword() {
    const length = 12;
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    this.generatedPassword = password;
    this.toast(`Password generated: ${password}`);
  }

  // Copy password to clipboard
  copyPassword() {
    if (this.generatedPassword) {
      navigator.clipboard.writeText(this.generatedPassword);
      this.toast('Password copied to clipboard');
    }
  }

  // Verify parent with student ID
  verifyParent() {
    try {
      // Get the student ID from the guardian's contact info
      const studentId = this.editDraft.idNumber;

      if (!studentId) {
        this.toast('No student ID found for this guardian', 'warning');
        return;
      }

      // Search for the student in the Students collection
      const studentsRef = collection(this.firestore, 'Students');
      const q = query(studentsRef, orderBy('idNumber', 'asc'));

      collectionData(q, { idField: 'id' }).subscribe({
        next: (students: any[]) => {
          const student = students.find(s => s.idNumber === studentId);

          if (student) {
            this.isVerified = true;
            this.verifiedStudent = student;
            this.toast(`✓ Child Verified! ${student.fullName}`, 'success');
          } else {
            this.toast('Student ID not found', 'danger');
            this.isVerified = false;
            this.verifiedStudent = null;
          }
        },
        error: (e: any) => {
          this.toast(`Verification failed: ${e?.message || e}`, 'danger');
          this.isVerified = false;
          this.verifiedStudent = null;
        }
      });
    } catch (e: any) {
      this.toast(`Verification failed: ${e?.message || e}`, 'danger');
    }
  }

  async saveEdit() {
    try {
      if (!this.editDraft.id) throw new Error('Missing document id');

      // Update user in their collection
      const ref = doc(this.firestore, this.editDraft.__col, this.editDraft.id);
      await updateDoc(ref, {
        fullName: this.editDraft.fullName ?? null,
        email: this.editDraft.email ?? null,
        contactNumber: this.editDraft.contactNumber ?? null,
        profilePicture: this.editDraft.profilePicture ?? null,
      });

      // If this is a verified guardian/child, save to List Of Families
      if (this.editDraft.__col === 'Students' && this.isVerified && this.verifiedStudent) {
        await this.saveFamilyRecord();
      }

      this.toast('User updated');
      this.debug(`Updated ${this.editDraft.id} in ${this.editDraft.__col}`);
      this.closeEdit();
    } catch (e: any) {
      this.toast(`Update failed: ${e?.message || e}`, 'danger');
      this.debug(`Update error: ${e?.message || e}`);
    }
  }

  private async saveFamilyRecord() {
    try {
      // Generate random UID
      const uid = this.generateRandomUid();

      // Generate random password
      const password = this.generateRandomPassword();

      // Create family record
      const familyRecord = {
        childName: this.verifiedStudent.fullName,
        childProfilePicture: this.verifiedStudent.profilePicture || '',
        childVerified: true,
        childsName: this.verifiedStudent.fullName,
        dateCreated: new Date().toISOString(),
        familyName: this.editDraft.fullName,
        gradeLevel: this.verifiedStudent.gradeLevel || '',
        nameOfTheCreator: this.editDraft.fullName,
        parentContactNumber: this.editDraft.contactNumber || '',
        parentEmail: this.editDraft.email || '',
        parentFullName: this.editDraft.fullName,
        parentProfilePicture: this.editDraft.profilePicture || '',
        role: 'owner',
        uid: uid,
        password: password,
        verifiedAt: new Date().toISOString(),
        verifiedBy: 'admin'
      };

      // Save to List Of Families collection
      const familiesRef = collection(this.firestore, 'List Of Families');
      const familyDocRef = doc(familiesRef, uid);
      await setDoc(familyDocRef, familyRecord);

      this.toast(`Family record created with UID: ${uid}`, 'success');
      this.debug(`Family record saved: ${uid}`);
    } catch (e: any) {
      this.toast(`Failed to save family record: ${e?.message || e}`, 'warning');
      this.debug(`Family record error: ${e?.message || e}`);
    }
  }

  private generateRandomUid(): string {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789';
    let uid = '';
    for (let i = 0; i < 28; i++) {
      uid += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return uid;
  }

  private generateRandomPassword(): string {
    const length = 12;
    const charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*';
    let password = '';
    for (let i = 0; i < length; i++) {
      password += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return password;
  }

  // ----- Delete -----
  async deleteUser(user: UserRow) {
    const alert = await this.alertCtrl.create({
      header: 'Delete User',
      message: `Are you sure you want to delete <b>${user.fullName || user.email || 'this user'}</b>? This cannot be undone.`,
      buttons: [
        { text: 'Cancel', role: 'cancel' },
        {
          text: 'Delete',
          role: 'destructive',
          handler: async () => {
            try {
              if (!user.id) throw new Error('Missing document id');
              const ref = doc(this.firestore, user.__col, user.id);
              await deleteDoc(ref);
              this.toast('User deleted');
              this.debug(`Deleted ${user.id} from ${user.__col}`);
            } catch (e: any) {
              this.toast(`Delete failed: ${e?.message || e}`, 'danger');
              this.debug(`Delete error: ${e?.message || e}`);
            }
          }
        }
      ]
    });
    await alert.present();
  }

  // Search functionality
  onSearchInput(event: any) {
    this.searchTerm = event.target.value;
    this.filterUsers();
  }

  filterUsers() {
    if (!this.searchTerm || this.searchTerm.trim() === '') {
      this.filteredUsers = [...this.allUsers];
      return;
    }

    const term = this.searchTerm.toLowerCase().trim();
    this.filteredUsers = this.allUsers.filter(user => {
      const fullName = (user.fullName || '').toLowerCase();
      const email = (user.email || '').toLowerCase();
      const contactNumber = (user.contactNumber || '').toLowerCase();
      const uid = (user.uid || '').toLowerCase();

      return fullName.includes(term) ||
             email.includes(term) ||
             contactNumber.includes(term) ||
             uid.includes(term);
    });
  }

  clearSearch() {
    this.searchTerm = '';
    this.filterUsers();
  }

  // helpers
  private async toast(message: string, color: 'primary'|'success'|'warning'|'danger'|'medium' = 'success') {
    const t = await this.toastCtrl.create({ message, duration: 1600, color, position: 'bottom' });
    await t.present();
  }
  private debug(msg: string) {
    const t = new Date().toLocaleTimeString();
    this.debugMessages.unshift(`[${t}] ${msg}`);
  }
}
