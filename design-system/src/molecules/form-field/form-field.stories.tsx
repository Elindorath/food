import { FormField } from './form-field'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    error: {
      control: 'text',
    },
    helperText: {
      control: 'text',
    },
    label: {
      control: 'text',
    },
    placeholder: {
      control: 'text',
    },
    required: {
      control: 'boolean',
    },
  },
  component: FormField,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Molecules/FormField',
} satisfies Meta<typeof FormField>

export default meta

type Story = StoryObj<typeof FormField>

const Default: Story = {
  args: {
    label: 'Email',
    placeholder: 'Enter your email',
  },
}

const RequiredStory: Story = {
  args: {
    label: 'Password',
    placeholder: 'Enter your password',
    required: true,
    secureTextEntry: true,
  },
}

const WithError: Story = {
  args: {
    error: 'This field is required',
    label: 'Email',
    placeholder: 'Enter your email',
  },
}

const WithHelperText: Story = {
  args: {
    helperText: 'Must be at least 3 characters',
    label: 'Username',
    placeholder: 'Enter your username',
  },
}

const Disabled: Story = {
  args: {
    defaultValue: 'Disabled value',
    editable: false,
    label: 'Disabled Field',
    placeholder: 'Cannot edit',
  },
}

export { Default, Disabled, RequiredStory as Required, WithError, WithHelperText }
