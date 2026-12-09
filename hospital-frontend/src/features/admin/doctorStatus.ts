import type { DoctorDto } from '../../api/client'
import { useDoctorStatus } from '../../data/mutations'
import { withStrandingCheck } from '../../data/stranding'
import { describeError } from '../../i18n/errors'
import { useI18n } from '../../i18n/useI18n'
import { personName } from '../../lib/names'
import { toast } from '../../ui/toastQueue'

export function useDoctorStatusToggle() {
  const { t } = useI18n()
  const status = useDoctorStatus()
  const toggle = async (doctor: DoctorDto, isActive: boolean) => {
    const name = personName(doctor.name)
    try {
      const result = await withStrandingCheck((cancel) => status.mutateAsync({ doctor, isActive, cancel }), {
        title: t.doctors.pauseAffectedTitle(name),
        keepLabel: t.doctors.keepBookable,
      })
      if (result === null) return
      toast.success(isActive ? t.doctors.nowBookable(name) : t.doctors.nowPaused(name))
    } catch (failure) {
      toast.error(t.doctors.statusFailed, { description: describeError(failure) })
    }
  }
  return { toggle, pendingId: status.isPending ? status.variables?.doctor.doctorId : undefined }
}
