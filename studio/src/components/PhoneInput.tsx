import type {ChangeEvent} from 'react'
import {set, unset, type StringInputProps, type StringRule} from 'sanity'

// Keeps only the digits while typing or pasting: "(516) 741-4799" is saved as 5167414799.
// The website adds the dashes back
export function PhoneInput(props: StringInputProps) {
  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    const digits = event.currentTarget.value.replace(/\D/g, '')
    // The US country code is left out
    const phone = digits.length === 11 && digits.startsWith('1') ? digits.slice(1) : digits
    props.onChange(phone ? set(phone) : unset())
  }

  return props.renderDefault({
    ...props,
    elementProps: {...props.elementProps, onChange: handleChange},
  })
}

export const phoneRule = (rule: StringRule) =>
  rule.custom((phone) => !phone || /^\d{10}$/.test(phone) || 'Enter a 10-digit phone number')
