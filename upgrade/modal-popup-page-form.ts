export class ProgrammeComponent {
  @ViewChild("formModal") formModal!: TemplateRef<any>;
  private modalRef?: NgbModalRef;
  programmeForm!: FormGroup;
  loadingMsg = DEFAULT_MESSAGE.LOADING_MESSAGE;
  disabled = "";
  active: any;
  showLoader?: boolean;
  selectedId = "";
  selectedItem: any;
  controlClicked = ActionControl.NO_ACTIVE_CONTROL;
  modalRef: any;
  showNoData = false;

  // Reactive computed state
  state = computed(() => this.commonService.state());
  private destroy$ = new Subject<void>();
  isFormDisabled = false;
  constructor(
    private fb: FormBuilder,
    private modalService: NgbModal,
    private http: HttpService,
    private commonService: CommonService,
    private toastr: ToastrService,
    private selectChainService: SelectChainService
  ) {
    this.routerParamsMap(); // if use paramType
    this.initializeForm();
  }

  //   optional based page
  routerParamsMap(): void {
  this.route.paramMap
    .pipe(takeUntil(this.destroy$))
    .subscribe(({ params }: any) => {
      this.controlClicked = params.get("action") ?? ActionControl.NO_ACTIVE_CONTROL;
      const id = params.get("id");
      if (id) this.getDetailsById(id);
    });
}

  ngOnInit() {
    this.getTableDataLoad();
    this.dropDownList();
  }

  /** ---------------- FORM ---------------- */
  initializeForm() {
    this.programmeForm = this.fb.group({
      p_name: [null, Validators.required],
      p_code: [null, Validators.required],
      p_type_of_programme: [null, Validators.required],
    });
  }

  get programmeFormControl(): { [key: string]: AbstractControl } {
    return this.programmeForm.controls;
  }

  markFormGroupTouched(formGroup: FormGroup) {
    Object.values(formGroup.controls).forEach((control) => {
      control instanceof FormGroup
        ? this.markFormGroupTouched(control)
        : control.markAsTouched();
    });
  }

  clearForm() {
    this.clearFormErrors();
    this.programmeForm.enable();
  }

  clearFormErrors() {
    Object.values(this.programmeForm.controls).forEach((control) => {
      control.setErrors(null);
      control.updateValueAndValidity();
    });
  }

  /** ---------------- TABLE ---------------- */
  getTableDataLoad() {
    const apiUrl = queryString.stringifyUrl({
      url: API.PROGRAMME_MANAGMENT,
      query: { deptId: this.selectChainService.selectedDepartment() || "" },
    });

    this.config = {
      isServerSideRendering: true,
      apiUrl,
      dataProperty: "data",
      dataCountProperty: "count",
      permissionKey: this.CHECK_PERMISSION_KEY,
      columns: [
        { type: "index", name: "#", property: "" },
        { type: "string", name: "Name", property: "p_name", isSortable: true },
        { type: "string", name: "Code", property: "p_code", isSortable: true },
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
        { type: "action", name: "", property: "" },
      ],
    };

    this.programmeTable?.loadData?.({ apiUrl });
  }

  /** ---------------- ACTION HANDLERS ---------------- */
  createNew() {
    this.resetActionForm();
    this.controlClicked = ActionControl.ADD;
    this.onPerformedAction();
  }

  resetActionForm() {
    this.clearForm();
    this.selectedId = "";
    this.controlClicked = ActionControl.NO_ACTIVE_CONTROL;
  }

  onActionClick(event: any) {
    this.selectedItem = event?.data ?? null;
    this.selectedId = event.data?.p_id ?? "";
    this.controlClicked = event.type || ActionControl.NO_ACTIVE_CONTROL;
    this.onPerformedAction();
  }

  onPerformedAction() {
    switch (this.controlClicked) {
      case "edit":
        this.openModal();
        this.onEditForm();
        break;
      case "view":
        this.openModal();
        this.onViewForm();
        break;
      case "remove":
        this.onConfirmAction();
        break;
    }
  }

  // Edit mode — enable form & load values
  onEditForm() {
    this.programmeForm.enable();
    this.isFormDisabled = false;
    this.patchFormValues();
  }

  // View mode — disable form & load values
  onViewForm() {
    this.programmeForm.disable();
    this.isFormDisabled = true;
    this.patchFormValues();
  }

  // Helper to populate the form
  patchFormValues() {
    if (this.selectedItem) {
      this.programmeForm.patchValue(this.selectedItem);
    }
  }

  //   [optional based page]
  /** ---------------- MODAL ---------------- */
  openModal() {
    this.modalRef = this.modalService.open(this.formModal, {
      windowClass: "effect-fall",
      size: "lg",
    });
  }

  closeModal() {
    this.modalRef ? this.modalRef.close() : this.modalService.dismissAll();
  }

  /** ---------------- CRUD ---------------- */
  onSubmit(event: Event) {
    event.preventDefault();
    this.programmeForm.markAllAsTouched();
    if (this.programmeForm.invalid)
      return this.markFormGroupTouched(this.programmeForm);

    const payload = this.getFormPayload();
    const apiCalls = {
      [ActionControl.EDIT]: () => this.updateProgramme(payload),
      [ActionControl.ADD]: () => this.createProgramme(payload),
    };
    apiCalls[this.controlClicked]?.();
  }

  getFormPayload() {
    return { ...this.programmeForm.value };
  }

  private createProgramme(payload: any) {
    this.handleApiCall(
      this.http.post(API.PROGRAMME_MANAGMENT, payload),
      DEFAULT_MESSAGE.GENERIC_CREATE_SUCCESS_MESSAGE
    );
  }

  private updateProgramme(payload: any) {
    this.handleApiCall(
      this.http.put(`${API.PROGRAMME_MANAGMENT}/${this.selectedId}`, payload),
      DEFAULT_MESSAGE.GENERIC_UPDATE_SUCCESS_MESSAGE
    );
  }

  private deleteProgramme() {
    this.handleApiCall(
      this.http.delete(`${API.PROGRAMME_MANAGMENT}/${this.selectedId}`),
      DEFAULT_MESSAGE.GENERIC_DELETE_SUCCESS_MESSAGE
    );
  }

  /** Generic API handler */
  private handleApiCall(api$: Observable<any>, successMsg: string) {
    this.commonService.updatedLoadingState();
    api$
      .pipe(
        takeUntil(this.destroy$),
        finalize(() => this.loader.stop())
      )
      .subscribe({
        next: () => {
          this.toastr.success(`Programme ${successMsg}`, "Success", {
            timeOut: 3000,
            positionClass: "toast-top-right",
          });
          this.programmeTable.loadData();
          this.resetActionForm();
          this.closeModal();
        },
        error: (error) => {
          this.toastr.error(
            error?.error?.message || DEFAULT_MESSAGE.ERROR,
            "Error",
            { timeOut: 3000, positionClass: "toast-top-right" }
          );
        },
        complete: () => {
          this.commonService.updatedLoadedState();
        },
      });
  }

  /** ---------------- DELETE CONFIRMATION ---------------- */
  onConfirmAction() {
    Swal.fire({
      title: "Are you sure?",
      text: "You won't be able to revert this!",
      icon: "warning",
      showCancelButton: true,
      confirmButtonColor: "#3085d6",
      cancelButtonColor: "#d33",
      confirmButtonText: "Yes, delete it!",
    }).then((result) => {
      if (result.isConfirmed) this.deleteProgramme();
    });
  }

  // Department [ROOT]
  departments: any = [];
  selectedDepartments = null;
  dropDownList() {
    const uri = `${API.DEPARTMENT_MASTER}`;
    this.http
      .get(uri)
      .takeUntil(this.destroy$)
      .subscribe({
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
  }

  //  [optional get param id] ========================================================
  getDetailsById(id: number) {
    const uri = `${API.COURSE_MANAGEMENT}/${id}`;
    this.http.get(uri).subscribe({
      next: (response: any) => {
        if (response?.data.length) {
          const event = { data: response.data, type: this.controlClicked };
          this.onActionClick(event);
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
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }
}
