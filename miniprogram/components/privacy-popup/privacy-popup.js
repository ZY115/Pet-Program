/**
 * 隐私授权弹窗。调用定位、选图、保存相册等隐私接口前，若用户尚未同意隐私指引，
 * 微信会触发 onNeedPrivacyAuthorization，这里弹出说明并由用户主动点击同意。
 * 注意：公众平台「用户隐私保护指引」里必须声明对应接口，否则真机直接报错。
 */
Component({
  data: { show: false, contractName: '《用户隐私保护指引》' },
  lifetimes: {
    attached() {
      this.bind()
    }
  },
  pageLifetimes: {
    // 监听只有一个，谁在前台谁接管
    show() {
      this.bind()
    }
  },
  methods: {
    bind() {
      if (!wx.onNeedPrivacyAuthorization) return
      wx.onNeedPrivacyAuthorization((resolve) => {
        this.resolver = resolve
        this.setData({ show: true })
        if (wx.getPrivacySetting) {
          wx.getPrivacySetting({
            success: (res) => this.setData({ contractName: res.privacyContractName || this.data.contractName })
          })
        }
      })
    },
    openContract() {
      if (wx.openPrivacyContract) wx.openPrivacyContract({})
    },
    onAgree() {
      if (this.resolver) this.resolver({ buttonId: 'privacy-agree', event: 'agree' })
      this.resolver = null
      this.setData({ show: false })
    },
    onDisagree() {
      if (this.resolver) this.resolver({ event: 'disagree' })
      this.resolver = null
      this.setData({ show: false })
    }
  }
})
