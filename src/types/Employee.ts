export type Employee = {
    id: number
    name: string
    phone: string
    bankName: string
    bankAccount: string
    dateOfBirth: string
    identityNumber: string
    joinDate: string
    workStatus: string
    /** Mã chức vụ — xem POSITION_OPTIONS */
    position?: string | null
    /** FULL_TIME | PROBATION | PART_TIME | INTERN */
    employmentType?: string | null
    email?: string | null
    resignDate?: string | null
    /** Link hồ sơ trên Google Drive / Sheet */
    profileUrl?: string | null
    note?: string
};
