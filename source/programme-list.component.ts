import { CommonModule, DOCUMENT } from "@angular/common";
import {
  Component,
  computed,
  effect,
  ElementRef,
  Inject,
  Renderer2,
  TemplateRef,
  ViewChild,
} from "@angular/core";
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from "@angular/forms";
import { Router } from "@angular/router";
import { DataTableComponent } from "@components/data-table/data-table.component";
import { DEFAULT_MESSAGE, API } from "@constant/api";
import { CLICKED_ACTION_ITEM } from "@constant/constants";
import {
  CONFIRM_MODAL_ACTIONS,
  CONFIRM_MODAL_CONTENT,
} from "@constant/modal.constant";
import { PERMISSIONS_ACTION_SUFFIX_KEYS, PERMISSIONS_GROUP, PERMISSIONS_GROUP_NAME } from "@constant/permissions";
import {
  ActionControl,
  IDataTableConfig,
} from "@interfaces/data-table.interface";
import { NgbModal, NgbModalRef, NgbModule } from "@ng-bootstrap/ng-bootstrap";
import { NgSelectModule } from "@ng-select/ng-select";
import { CollegeService } from "@services/college.service";
import { CommonService } from "@services/common.service";
import { HttpService } from "@services/http.service";
import { Menu, NavService } from "@services/nav.service";
import { SelectChainService } from "@services/select-chain.service";
import { UserService } from "@services/user.service";
import { ToastrService } from "ngx-toastr";
import queryString from "query-string";
import { Subscription } from "rxjs";
import { CheckPermissionPipe } from "src/app/shared/pipes/permissions.pipe";
import { SharedModule } from "src/app/shared/shared.module";
import Swal from "sweetalert2";
import { AlertInfoComponent } from "../../../shared/components/alert-info/alert-info.component";

@Component({
  selector: "app-programme-list",
  standalone: true,
  imports: [
    SharedModule,
    NgbModule,
    FormsModule,
    ReactiveFormsModule,
    NgSelectModule,
    CommonModule,
    DataTableComponent,
    CheckPermissionPipe,
    AlertInfoComponent
],
  providers: [CommonService,CheckPermissionPipe],
  templateUrl: "./programme-list.component.html",
  styleUrl: "./programme-list.component.scss",
})
export class ProgrammeListComponent {
  @ViewChild("programmeTable") programmeTable!: DataTableComponent;

  @ViewChild("formModal") formModal!: TemplateRef<any>;
  private modalRef?: NgbModalRef;

  showNoData: boolean = false;
  @ViewChild("confirmationModal") confirmationModal!: any;
  CONFIRM_MODAL_ACTIONS = CONFIRM_MODAL_ACTIONS;
  transactionInfoModal = false;

  deleteConfirmDialogConfig: any = {
    // Delete confirmation
    type: CONFIRM_MODAL_CONTENT.TYPE,
    title: CONFIRM_MODAL_CONTENT.TITLE,
    message: CONFIRM_MODAL_CONTENT.MESSAGE,
  };

  controlClicked!: ActionControl;
  selectedId = "";
  selectedItem = null;
  actionAdd = CLICKED_ACTION_ITEM.ADD;
  actionView = CLICKED_ACTION_ITEM.VIEW;
  actionEdit = CLICKED_ACTION_ITEM.EDIT;
  config!: IDataTableConfig;
  SELECTED_DEPART_ID = computed(()=> this.selectChainService.selectedDepartment())
  // permission:
  public PERMISSIONS_ACTION_SUFFIX_KEYS = PERMISSIONS_ACTION_SUFFIX_KEYS;
  CHECK_PERMISSION_KEY = PERMISSIONS_GROUP_NAME.PROGRAMMES
  constructor(
    private fb: FormBuilder,
    private modalService: NgbModal,
    private http: HttpService,
    private commonService: CommonService,
    private toastr: ToastrService,
    private selectChainService : SelectChainService
  ) {
    this.initializeForm();
    effect(() => {
      this.getTableDataLoad();
    });
  }

  ngOnInit() {
    this.dropDownList();
  }

  getTableDataLoad() {
   const apiUrl = queryString.stringifyUrl({
      url: `${API.PROGRAMME_MANAGMENT}`,
      query: { deptId: this.selectChainService.selectedDepartment() || "" },
    });
    this.config = { 
      isServerSideRendering: true,
      apiUrl: `${apiUrl}`,
      dataProperty: "data",
      dataCountProperty: "count",
      permissionKey:this.CHECK_PERMISSION_KEY,
      columns: [
        {
          type: "index",
          name: "#",
          property: "",
        },
        {
          type: "string",
          name: "Name",
          property: "p_name",
          isSortable: true,
        },
        {
          type: "string",
          name: "Code",
          property: "p_code",
          isSortable: true,
        },
        {
          type: "string",
          name: "Type OF Programme",
          property: "mtop_name",
          isSortable: true,
        },
        {
          type: "string",
          name: "Department",
          property: "d_name",
          isSortable: true,
        },
        {
          type: "date",
          name: "Created on",
          property: "p_created_on",
          isSortable: true,
        },
        {
          type: "action",
          name: "",
          property: "",
        },
      ],
    };
    this.programmeTable?.loadData?.({apiUrl:apiUrl})
  }

  onActionClick(event: any) {
    this.selectedItem = event?.data ?? null;
    const type = event.type;
    this.selectedId = event.data.p_id;
    switch (type) {
      case CLICKED_ACTION_ITEM.EDIT:
        this.controlClicked = ActionControl.EDIT;
        break;
      case CLICKED_ACTION_ITEM.VIEW:
        this.controlClicked = ActionControl.VIEW;
        break;
      case CLICKED_ACTION_ITEM.REMOVE:
        this.controlClicked = ActionControl.REMOVE;
        break;
      case CLICKED_ACTION_ITEM.ADD:
        this.controlClicked = ActionControl.ADD;
        break;
    }
    this.onPerformedAction();
  }

  onPerformedAction() {
    switch (this.controlClicked) {
      case CLICKED_ACTION_ITEM.EDIT:
      case CLICKED_ACTION_ITEM.VIEW:
        this.openModal();
        this.formLoadRawValue();
        break;
      case CLICKED_ACTION_ITEM.REMOVE:
        this.onConfirmAction();
        break;
      case CLICKED_ACTION_ITEM.ADD:
        this.openModal();
        break;
    }
  }

  createNew() {
    this.resetActionForm();
    this.controlClicked = ActionControl.ADD;
    this.onPerformedAction();
  }

  onNoData(isNoData: boolean) {
    this.showNoData = isNoData && !this.programmeTable.searchInput;
  }

  openModal() {
    this.modalService.open(this.formModal, {
      windowClass: "effect-fall",
      size: "lg",
    });
  }

  closeModal() {
    if (this.modalRef) {
      this.modalRef.close();
    } else {
      this.modalService.dismissAll();
    }
  }
  // Delete action --------------------------------------
  onConfirmAction() {
    Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
    }).then((result: { isConfirmed: any }) => {
      if (result.isConfirmed) {
        this.onDelete();
      }
    });
  }

  onDelete() {
    this.commonService.updatedLoadingState();
    const collegeSubscription$ = this.http
      .delete(`${API.PROGRAMME_MANAGMENT}/${this.selectedId}`)
      .subscribe({
        next: (response: any) => {
          //  delete success notifcaition
          this.toastr.success(
            "Programme" + " " + DEFAULT_MESSAGE.GENERIC_DELETE_SUCCESS_MESSAGE,
            "Success",
            {
              timeOut: 3000,
              positionClass: "toast-top-right",
            }
          );
          this.programmeTable.loadData();
          this.commonService.updatedLoadedState();
        },
        error: (error: any) => {
          this.commonService.updatedLoadedState();
          this.toastr.error(
            error?.error?.message || DEFAULT_MESSAGE.ERROR,
            "Error",
            {
              timeOut: 3000,
              positionClass: "toast-top-right",
            }
          );
        },
        complete: () => {
          this.onTriggerUpdateEntityConfig();
        },
      });
    this.subscriptions.push(collegeSubscription$);
  }
  resetItem() {
    this.selectedId = "";
    this.controlClicked = ActionControl.ADD;
  }
  // --------------------------------------------------
  programmeForm!: FormGroup;
  subscriptions: Subscription[] = [];
  loadingMsg = DEFAULT_MESSAGE.LOADING_MESSAGE;

  disabled = "";
  active: any;
  showLoader: boolean | undefined;

  // signal computed
  state = computed(() => this.commonService.state()); //state flag bindings

  initializeForm() {
    this.programmeForm = this.fb.group({
      p_name: [null, [Validators.required]],
      p_code: [null, [Validators.required]],
      p_type_of_programme: [null, [Validators.required]],
      p_dept_id: [this.SELECTED_DEPART_ID() || null, [Validators.required]],
    });
  }

  get programmeFormControl(): { [key: string]: AbstractControl } {
    return this.programmeForm.controls;
  }

  // marks all form controls in the given form group as touched.
  markFormGroupTouched(formGroup: FormGroup) {
    Object.values(formGroup.controls).forEach((control) => {
      if (control instanceof FormGroup) {
        this.markFormGroupTouched(control);
      } else {
        control.markAsTouched();
      }
    });
  }

  // resets the form to its initial state.
  clearForm() {
    this.programmeForm.reset({
      p_dept_id: this.SELECTED_DEPART_ID() || null //based on entity config
    });
    this.clearFormErrors();
    this.programmeForm.enable();
  }

  // clears validation errors for all form controls in the form group.
  clearFormErrors() {
    Object.keys(this.programmeForm.controls).forEach((key) => {
      const control = this.programmeForm.get(key);
      if (control) {
        control.setErrors(null); // Clear validation errors without removing validators
        control.updateValueAndValidity(); // Update control's validity
      }
    });
  }

  onSubmit(event: Event) {
    event.preventDefault();
    this.programmeForm.markAllAsTouched();
    if (this.programmeForm.invalid) {
      this.markFormGroupTouched(this.programmeForm);
      return;
    }
    const payload = this.getFormToPayload();
    if (this.selectedId && this.controlClicked === ActionControl.EDIT) {
      this.UpdateForm(payload);
    } else {
      this.CreationForm(payload);
    }
  }

  getFormToPayload() {
    return { ...this.programmeForm.value };
  }

  formLoadRawValue() {
    if (this.controlClicked === CLICKED_ACTION_ITEM.VIEW)
      this.programmeForm.disable();
    // Assign object values to form controls
    this.patchFormValues();
  }

  patchFormValues() {
    if (this.selectedItem) this.programmeForm.patchValue(this.selectedItem);
  }

  CreationForm(payload: any) {
    this.commonService.updatedLoadingState();
    let loginSubscription$ = this.http
      .post(API.PROGRAMME_MANAGMENT, this.programmeForm.value)
      .subscribe({
        next: (response: any) => {
          this.toastr.success(
            "Programme" + " " + DEFAULT_MESSAGE.GENERIC_CREATE_SUCCESS_MESSAGE,
            "success",
            {
              timeOut: 3000,
              positionClass: "toast-top-right",
            }
          );
          this.resetActionForm();
          this.programmeTable.loadData();
          this.commonService.updatedLoadedState();
          this.closeModal(); // Close the modal after submission
        },
        error: (error) => {
          this.commonService.updatedLoadedState();
          this.toastr.error(
            error?.error?.message || DEFAULT_MESSAGE.ERROR,
            "error",
            {
              timeOut: 3000,
              positionClass: "toast-top-right",
            }
          );
        },
        complete: () => {
          this.onTriggerUpdateEntityConfig();
        },
      });
    this.subscriptions.push(loginSubscription$);
  }

  resetActionForm() {
   this.clearForm();
    this.selectedId = "";
    this.controlClicked = ActionControl.NO_ACTIVE_CONTROL;
  }

  UpdateForm(payload: any) {
    this.commonService.updatedLoadingState();
    const customerSubscription$ = this.http
      .put(API.PROGRAMME_MANAGMENT + "/" + this.selectedId, payload)
      .subscribe({
        next: (response) => {
          this.toastr.success(
            "Programme" + " " + DEFAULT_MESSAGE.GENERIC_UPDATE_SUCCESS_MESSAGE,
            "success",
            {
              timeOut: 3000,
              positionClass: "toast-top-right",
            }
          );
          this.resetActionForm();
          this.programmeTable.loadData();
          this.commonService.updatedLoadedState();
          this.closeModal(); // Close the modal after submission
        },
        error: (error) => {
          this.commonService.updatedLoadedState();
          this.toastr.error(
            error?.error?.message || DEFAULT_MESSAGE.ERROR,
            "error",
            {
              timeOut: 3000,
              positionClass: "toast-top-right",
            }
          );
        },
        complete: () => {
          this.onTriggerUpdateEntityConfig();
        },
      });
    this.subscriptions.push(customerSubscription$);
  }

  // --------------------------------------------------------
  // dropDown list api - Masters
  // --------------------------------------------------------
  dropDownList() {
    this.getDepartments(); //root
    this.getTypeOfProgramme();
  }

  // Department [ROOT]
  departments: any = [];
  selectedDepartments = null;
  getDepartments() {
    const uri = `${API.DEPARTMENT_MASTER}`;
    const dataGetSubscription$ = this.http.get(uri).subscribe({
      next: (response: any) => {
        if (response?.data.length) {
          this.departments = response?.data.map((elem: any) => ({
            id: elem.d_id,
            name: elem.d_name,
          }));
        }
      },
      error: (error) => {
        this.toastr.error(
          error?.error?.message || DEFAULT_MESSAGE.ERROR,
          "error",
          {
            timeOut: 3000,
            positionClass: "toast-top-right",
          }
        );
      },
    });
    this.subscriptions.push(dataGetSubscription$);
  }

  //  Type of programme:
  typeOfProgrammes: any = [];
  selectedTypeOfProgrammes = null;
  getTypeOfProgramme() {
    const uri = `${API.TYPE_OF_PROGRAMME_MASTER}`;
    const dataGetSubscription$ = this.http.get(uri).subscribe({
      next: (response: any) => {
        if (response?.data.length) {
          this.typeOfProgrammes = response?.data.map((elem: any) => ({
            id: elem.mtop_id,
            name: elem.mtop_name,
          }));
        }
      },
      error: (error) => {
        this.toastr.error(
          error?.error?.message || DEFAULT_MESSAGE.ERROR,
          "error",
          {
            timeOut: 3000,
            positionClass: "toast-top-right",
          }
        );
      },
    });
    this.subscriptions.push(dataGetSubscription$);
  }

  onTriggerUpdateEntityConfig() {
    this.selectChainService.getProgrammes();
  }

  ngOnDestroy(): void {
    this.subscriptions.forEach((sb) => sb.unsubscribe());
  }
}
