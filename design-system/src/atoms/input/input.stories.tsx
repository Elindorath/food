import { Input } from './input'

import type { Meta, StoryObj } from '@storybook/react-native-web-vite'

const meta = {
  argTypes: {
    editable: {
      control: 'boolean',
    },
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
  },
  component: Input,
  parameters: {
    layout: 'centered',
  },
  tags: ['autodocs'],
  title: 'Atoms/Input',
} satisfies Meta<typeof Input>

export default meta

type Story = StoryObj<typeof Input>

const Default: Story = {
  args: {
    placeholder: 'Enter text...',
  },
}

const WithLabel: Story = {
  args: {
    label: 'Email',
    placeholder: 'Enter your email',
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
    helperText: 'Must be at least 8 characters',
    label: 'Password',
    placeholder: 'Enter your password',
  },
}

const Disabled: Story = {
  args: {
    defaultValue: 'Disabled value',
    editable: false,
    label: 'Disabled Input',
    placeholder: 'Cannot edit',
  },
}

const WithSuffix: Story = {
  args: {
    keyboardType: 'numeric',
    label: 'Quantité',
    placeholder: '0',
    suffix: 'g',
  },
}

const Multiline: Story = {
  args: {
    label: 'Description',
    multiline: true,
    placeholder: 'Décrivez la recette',
  },
}

const Password: Story = {
  args: {
    label: 'Password',
    placeholder: 'Enter your password',
    secureTextEntry: true,
  },
}

export { Default, Disabled, Multiline, Password, WithError, WithHelperText, WithLabel, WithSuffix }
